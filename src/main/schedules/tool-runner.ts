import { randomUUID } from 'node:crypto'
import type {
  ScheduleNotification,
  ScheduleRecord,
  ScheduleRunStatus
} from '../../shared/schedule-types'
import type { RunToolInput, ToolDetail, ToolRunResult } from '../../shared/tool-types'
import type { ProjectRegistry } from '../projects/registry'
import { reportTarget } from './report-sinks'

/** One line at most; keeps a tool summary readable in a list or notification. */
const SUMMARY_CAP = 240

/** Combined stdout and stderr kept on a run row, before the marker is added. */
const OUTPUT_CAP = 4_000

/** The Toolbox calls a scheduled run needs; the service satisfies this shape. */
export interface ToolboxRunPort {
  get(id: string): Promise<ToolDetail | null>
  run(input: RunToolInput): Promise<ToolRunResult>
}

/** What one scheduled tool run produced, whether it ran or was refused. */
export interface ToolRunOutcome {
  status: 'succeeded' | 'failed' | 'skipped'
  /** One line, at most 240 characters. */
  summary: string
  /** Combined stdout and stderr, at most 4000 characters. */
  output: string | null
  exitCode: number | null
  toolID: string
  toolVersion: number | null
  toolHash: string | null
  error: string | null
}

/** What the ticker needs from a tool runner. */
export interface ScheduleToolRunnerPort {
  run(record: ScheduleRecord): Promise<ToolRunOutcome>
  report(
    schedule: ScheduleRecord,
    outcome: ToolRunOutcome,
    record: (notification: ScheduleNotification) => Promise<void>,
    status: (outcome: 'sent' | 'failed', error?: string) => Promise<void>
  ): void
}

/** The first non-empty line of a stream, for a one-line summary. */
function firstLine(text: string): string {
  return (
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? ''
  )
}

/** A one-line summary, preferring stdout, then stderr, then a placeholder. */
function summarise(stdout: string, stderr: string): string {
  const line = firstLine(stdout) || firstLine(stderr) || 'No output.'
  return line.length > SUMMARY_CAP ? `${line.slice(0, SUMMARY_CAP)}…` : line
}

/** Combined stdout and stderr, capped with an explicit truncation marker. */
function combineOutput(stdout: string, stderr: string): string | null {
  const text = [stdout.trimEnd(), stderr.trimEnd()].filter((part) => part.length > 0).join('\n')
  if (!text) return null
  return text.length > OUTPUT_CAP ? `${text.slice(0, OUTPUT_CAP)}\n…[truncated]` : text
}

/** A refusal that never ran the tool: the pin, the tool or the id is unusable. */
function refusal(
  record: ScheduleRecord,
  status: 'failed' | 'skipped',
  message: string
): ToolRunOutcome {
  return {
    status,
    summary: message.length > SUMMARY_CAP ? `${message.slice(0, SUMMARY_CAP)}…` : message,
    output: null,
    exitCode: null,
    toolID: record.toolID ?? '',
    toolVersion: record.toolVersion,
    toolHash: null,
    error: message
  }
}

/** Map a finished process to a schedule outcome, naming the failure precisely. */
function toOutcome(result: ToolRunResult, name: string): ToolRunOutcome {
  const base = {
    summary: summarise(result.stdout, result.stderr),
    output: combineOutput(result.stdout, result.stderr),
    exitCode: result.exitCode,
    toolID: result.toolID,
    toolVersion: result.version,
    toolHash: result.hash
  }
  if (result.ok) return { ...base, status: 'succeeded', error: null }
  const firstError = firstLine(result.stderr)
  const error = result.timedOut
    ? `Tool "${name}" timed out before it finished.`
    : result.exitCode === null
      ? `Tool "${name}" did not start.`
      : `Tool "${name}" exited with code ${result.exitCode}${firstError ? `: ${firstError}` : '.'}`
  return { ...base, status: 'failed', error }
}

/** The run status a tool outcome maps to in the log row. */
export function toolRunStatus(status: ToolRunOutcome['status']): ScheduleRunStatus {
  if (status === 'succeeded') return 'succeeded'
  return status === 'skipped' ? 'skipped' : 'failed'
}

/** Only a successful tool notification reads as succeeded; refused runs read as failed. */
function notificationOutcome(status: ToolRunOutcome['status']): 'succeeded' | 'failed' {
  return status === 'succeeded' ? 'succeeded' : 'failed'
}

/** A short status word for the wrapped message body. */
function statusWord(status: ToolRunOutcome['status']): string {
  return status === 'succeeded' ? 'finished' : status
}

/**
 * When to use: execute a schedule that runs a toolbox tool instead of an agent.
 * It resolves the tool and its pinned version, runs it in the project folder,
 * and reports the result through the same notify/message contract as an agent
 * run. A missing, archived or moved tool is a recorded outcome, never a throw.
 */
export class ScheduleToolRunner implements ScheduleToolRunnerPort {
  constructor(
    private readonly toolbox: ToolboxRunPort,
    private readonly projects: ProjectRegistry,
    private readonly prompt: (sessionID: string, text: string) => Promise<void>
  ) {}

  /** Run one schedule's tool, or explain why it could not run. */
  async run(record: ScheduleRecord): Promise<ToolRunOutcome> {
    const toolID = record.toolID
    if (!toolID) return refusal(record, 'failed', 'This schedule has no tool selected.')
    let detail: ToolDetail | null
    try {
      detail = await this.toolbox.get(toolID)
    } catch (error) {
      return refusal(record, 'failed', `${toolID} could not be read: ${messageOf(error)}`)
    }
    if (!detail) return refusal(record, 'failed', `Tool "${toolID}" no longer exists.`)
    if (detail.manifest.archivedAt !== null) {
      return refusal(record, 'failed', `Tool "${detail.manifest.name}" is archived.`)
    }
    // Never silently run a different version: a pin that no longer matches
    // asks for review instead of running the new code.
    const pinned = record.toolVersion
    if (pinned !== null && detail.manifest.version !== pinned) {
      return refusal(
        record,
        'skipped',
        `Tool "${detail.manifest.name}" is now v${detail.manifest.version}, but this schedule is pinned to v${pinned}. Review the schedule to use the new version.`
      )
    }
    const project = record.projectID ? await this.projects.get(record.projectID) : undefined
    try {
      const result = await this.toolbox.run({
        id: toolID,
        input: record.toolInput ?? {},
        cwd: project?.folder
      })
      return toOutcome(result, detail.manifest.name)
    } catch (error) {
      return refusal(record, 'failed', messageOf(error))
    }
  }

  /**
   * Forward a finished tool run to its report target. Notify records a
   * notification; message posts the wrapped report to the target session.
   */
  report(
    schedule: ScheduleRecord,
    outcome: ToolRunOutcome,
    record: (notification: ScheduleNotification) => Promise<void>,
    status: (outcome: 'sent' | 'failed', error?: string) => Promise<void>
  ): void {
    const target = reportTarget(schedule)
    if (!target) return
    void this.deliver(schedule, outcome, target, record, status)
  }

  private async deliver(
    schedule: ScheduleRecord,
    outcome: ToolRunOutcome,
    target: string,
    record: (notification: ScheduleNotification) => Promise<void>,
    status: (outcome: 'sent' | 'failed', error?: string) => Promise<void>
  ): Promise<void> {
    if (schedule.reportMode === 'notify') {
      try {
        await record({
          id: randomUUID(),
          runAt: Date.now(),
          outcome: notificationOutcome(outcome.status),
          summary: outcome.summary,
          targetSessionID: target,
          sessionID: null,
          readAt: null
        })
        await status('sent')
      } catch (error) {
        await status('failed', messageOf(error))
      }
      return
    }
    const text = outcome.output ?? outcome.summary
    const body = `**Scheduled · ${schedule.name}** ${statusWord(outcome.status)} at ${new Date().toLocaleString()}.\n\n${text}`
    try {
      await this.prompt(target, body)
      await status('sent')
    } catch (error) {
      console.warn('[schedules] tool report delivery failed:', messageOf(error))
      await status('failed', messageOf(error))
    }
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

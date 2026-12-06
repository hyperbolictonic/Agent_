import type { ScheduleRecord, ScheduleRunStatus } from '../../shared/schedule-types'
import type { ScheduleLog } from './log'
import type { ScheduleStore } from './registry'
import { reportSinks } from './report-sinks'
import type { ScheduleToolRunnerPort, ToolRunOutcome } from './tool-runner'
import { toolRunStatus } from './tool-runner'

/** What one tool tick needs from the scheduler. */
export interface ToolTickDeps {
  store: ScheduleStore
  log: ScheduleLog | undefined
  runner: ScheduleToolRunnerPort | undefined
  changed: () => void
}

/** Turn an unexpected throw into a failed outcome the run log can still keep. */
function thrownOutcome(record: ScheduleRecord, error: unknown): ToolRunOutcome {
  const message = error instanceof Error ? error.message : String(error)
  return {
    status: 'failed',
    summary: message.slice(0, 240),
    output: null,
    exitCode: null,
    toolID: record.toolID ?? '',
    toolVersion: record.toolVersion,
    toolHash: null,
    error: message
  }
}

/**
 * When to use: run one due tool schedule. It records the run row, updates the
 * schedule's last-run fields, and forwards the outcome to the report target.
 * No session is created, adopted, watched or pruned.
 */
export async function runToolSchedule(
  deps: ToolTickDeps,
  record: ScheduleRecord,
  startedAt: number
): Promise<void> {
  const runner = deps.runner
  if (!runner) {
    await deps.store
      .update(record.id, {
        lastRunAt: startedAt,
        lastStatus: 'failed',
        lastError: 'Tool runs are not available.'
      })
      .catch(() => undefined)
    return
  }
  let outcome: ToolRunOutcome
  try {
    outcome = await runner.run(record)
  } catch (error) {
    outcome = thrownOutcome(record, error)
  }
  const status: ScheduleRunStatus = toolRunStatus(outcome.status)
  const runID = deps.log?.startRun({
    scheduleID: record.id,
    sessionID: null,
    startedAt,
    sessionStartedAt: null,
    reportMode: record.reportMode,
    reportTargetID: record.reportSessionID,
    kind: 'tool',
    toolID: outcome.toolID,
    toolVersion: outcome.toolVersion,
    toolHash: outcome.toolHash
  })
  await deps.store
    .update(record.id, {
      lastRunAt: startedAt,
      lastStatus: outcome.status,
      lastError: outcome.error
    })
    .catch(() => undefined)
  if (deps.log && runID) {
    deps.log.finishRun(
      runID,
      status,
      outcome.summary,
      outcome.error,
      null,
      outcome.output,
      outcome.exitCode
    )
  }
  const sinks = reportSinks(deps.store, record.id, deps.log, runID, deps.changed)
  runner.report(record, outcome, sinks.record, sinks.status)
}

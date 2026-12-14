import { randomUUID } from 'node:crypto'
import { resolveModel } from '../../shared/agent-config'
import type { AppEvent } from '../../shared/events'
import type {
  ScheduleNotification,
  ScheduleRecord,
  ScheduleRunUsage
} from '../../shared/schedule-types'
import type { Bot, ChatTurn, TextPart } from '../../shared/types'
import type { BotRegistry } from '../bots/registry'
import type { ChatRegistry } from '../chats/registry'
import { resolveProjectPool } from '../chats/project-session'
import type { OpenCodePort } from '../opencode/port'
import { rosterInstruction, writeProjectConfig } from '../projects/config'
import type { ProjectRegistry } from '../projects/registry'
import type { RoleRegistry } from '../roles/registry'
import type { SettingsService } from '../settings'
import type { TeamRegistry } from '../teams/registry'
import type { ImagesFolderResolver } from '../workspaces/images'
import { reportTarget } from './report-sinks'
import { startsFresh } from './session-policy'
import { sumUsage } from './usage'
import type { RunWaitResult, RunWatcher } from './watcher'

/** Standing instruction so a scheduled session does not wait for a human. */
const UNATTENDED =
  'This session was started by a schedule and runs unattended. Do not ask clarifying questions; make sensible assumptions, complete the task, and summarise what you did.'

/** How long a report waits for the run to finish before giving up. */
const REPORT_TIMEOUT_MS = 60 * 60 * 1000

/** The session a run used; `fresh` tells the service to record its start. */
export interface ScheduleRunResult {
  sessionID: string
  fresh: boolean
  sessionStartedAt: number
  /** When the prompt was sent, so a report only reads this run's reply. */
  startedAt: number
}

/** What a run left behind: its last reply and what it spent. */
export interface RunRead {
  summary: string
  usage: ScheduleRunUsage | null
}

/** What the scheduler service needs from a run. */
export interface ScheduleRunnerPort {
  run(schedule: ScheduleRecord): Promise<ScheduleRunResult>
  /** Remember completion events so a report can wait for its run. */
  observe?(event: AppEvent): void
  /** Resolve when this run's session finishes. */
  whenSettled?(sessionID: string): Promise<RunWaitResult>
  /** This run's last reply and usage, read from one transcript call. */
  readRun?(sessionID: string, startedAt: number): Promise<RunRead>
  /** Forward a finished run to its report target, according to its mode. */
  report?(
    schedule: ScheduleRecord,
    result: ScheduleRunResult,
    record: (notification: ScheduleNotification) => Promise<void>,
    status: (outcome: 'sent' | 'failed', error?: string) => Promise<void>
  ): void
  /** Remove retired sessions and their chat links; errors are logged, not thrown. */
  prune?(sessionIDs: string[]): Promise<void>
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The last assistant text in a transcript, for a run report. */
function lastReply(turns: ChatTurn[]): string {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index]
    if (turn.role !== 'assistant') continue
    const text = turn.parts
      .filter((part): part is TextPart => part.type === 'text')
      .map((part) => part.text)
      .join('\n')
      .trim()
    if (text) return text
  }
  return ''
}

/**
 * Start one session for a schedule and send its prompt. A schedule keeps one
 * session across runs so its history is easy to find; optional rotation starts
 * a fresh session after a set number of days. A project schedule runs inside
 * the project folder and is linked to it.
 */
export class ScheduleRunner implements ScheduleRunnerPort {
  constructor(
    private readonly bots: BotRegistry,
    private readonly settings: SettingsService,
    private readonly port: OpenCodePort,
    private readonly chats: ChatRegistry,
    private readonly projects: ProjectRegistry,
    private readonly roles: RoleRegistry,
    private readonly teams: TeamRegistry,
    private readonly runs: RunWatcher,
    private readonly images?: ImagesFolderResolver
  ) {}

  observe(event: AppEvent): void {
    this.runs.observe(event)
  }

  async run(schedule: ScheduleRecord): Promise<ScheduleRunResult> {
    const startedAt = Date.now()
    const bots = await this.bots.list()
    const bot = bots.find((item) => item.id === schedule.botID)
    if (!bot) throw new Error('The agent for this schedule no longer exists')
    const settings = await this.settings.read()
    const model =
      resolveModel(
        bot.profile,
        { freeModel: settings.defaultFreeModel, paidModel: settings.defaultPaidModel },
        settings.defaultSpendMode
      ) ?? bot.model
    const title = `Scheduled · ${schedule.name}`
    const project = schedule.projectID ? await this.projects.get(schedule.projectID) : undefined

    if (!project) {
      const session = await this.ensureSession(
        schedule,
        bot,
        model,
        title,
        bot.workspace,
        startedAt
      )
      await this.port
        .setInstruction(session.sessionID, 'schedule', UNATTENDED)
        .catch(() => undefined)
      this.runs.begin(session.sessionID)
      await this.port.prompt(session.sessionID, schedule.prompt)
      return session
    }

    const { teams, resolved } = await resolveProjectPool({
      project,
      bots,
      settings,
      roles: this.roles,
      teams: this.teams
    })
    const updated = await this.projects.setRoster(
      project.id,
      resolved.map((item) => item.participant)
    )
    await writeProjectConfig(updated, teams, resolved, this.images)

    const session = await this.ensureSession(schedule, bot, model, title, project.folder, startedAt)
    try {
      const participants = resolved.map((item) => item.participant)
      await this.port
        .setInstruction(session.sessionID, 'roster', rosterInstruction(participants))
        .catch(() => undefined)
      await this.port
        .setInstruction(session.sessionID, 'schedule', UNATTENDED)
        .catch(() => undefined)
      await this.chats.linkToProject({
        sessionID: session.sessionID,
        name: title,
        botID: bot.id,
        workspace: project.folder,
        projectID: project.id,
        participants
      })
      this.runs.begin(session.sessionID)
      await this.port.prompt(session.sessionID, schedule.prompt)
      return session
    } catch (error) {
      if (session.fresh) await this.port.removeSession(session.sessionID).catch(() => undefined)
      throw error
    }
  }

  whenSettled(sessionID: string): Promise<RunWaitResult> {
    return this.runs.wait(sessionID, REPORT_TIMEOUT_MS)
  }

  /** Read only the turns produced by this run, so reuse cannot leak an old reply. */
  async readRun(sessionID: string, startedAt: number): Promise<RunRead> {
    const turns = await this.port.messages(sessionID)
    const own = turns.filter((turn) => turn.createdAt >= startedAt)
    return { summary: lastReply(own), usage: sumUsage(own) }
  }

  /** Remove pruned transcripts and their chat links; never throw at the caller. */
  async prune(sessionIDs: string[]): Promise<void> {
    for (const sessionID of sessionIDs) {
      await this.port.removeSession(sessionID).catch((error) => {
        console.warn('[schedules] could not prune session:', messageOf(error))
      })
      await this.chats.removeBySession(sessionID).catch((error) => {
        console.warn('[schedules] could not prune chat link:', messageOf(error))
      })
    }
  }

  report(
    schedule: ScheduleRecord,
    result: ScheduleRunResult,
    record: (notification: ScheduleNotification) => Promise<void>,
    status: (outcome: 'sent' | 'failed', error?: string) => Promise<void>
  ): void {
    const target = reportTarget(schedule, result.sessionID)
    if (!target) return
    void this.forward(schedule, result, target, record, status)
  }

  /** Wait for the run to finish, then notify or message the report session. */
  private async forward(
    schedule: ScheduleRecord,
    result: ScheduleRunResult,
    target: string,
    record: (notification: ScheduleNotification) => Promise<void>,
    status: (outcome: 'sent' | 'failed', error?: string) => Promise<void>
  ): Promise<void> {
    const outcome = await this.runs.wait(result.sessionID, REPORT_TIMEOUT_MS)
    if (outcome === 'timeout') {
      await status('failed', 'The run did not finish before the report timed out.')
      return
    }
    let readError: string | null = null
    const turns = await this.port.messages(result.sessionID).catch((error) => {
      readError = messageOf(error)
      console.warn('[schedules] could not read the run reply:', readError)
      return [] as ChatTurn[]
    })
    // Only turns from this run: a reused session keeps earlier answers after a
    // failed or interrupted run that produced no text of its own.
    const reply = lastReply(turns.filter((turn) => turn.createdAt >= result.startedAt))
    const statusText = outcome === 'succeeded' ? 'finished' : outcome
    const text = reply || 'The run ended without a reply.'
    if (schedule.reportMode === 'notify') {
      try {
        await record({
          id: randomUUID(),
          runAt: Date.now(),
          outcome,
          summary: text.replace(/\s+/g, ' ').trim().slice(0, 240),
          targetSessionID: target,
          sessionID: result.sessionID,
          readAt: null
        })
        await status(readError ? 'failed' : 'sent', readError ?? undefined)
      } catch (error) {
        await status('failed', messageOf(error))
      }
      return
    }
    const body = `**Scheduled · ${schedule.name}** ${statusText} at ${new Date().toLocaleString()}.\n\n${text}`
    try {
      await this.port.prompt(target, body)
      await status(readError ? 'failed' : 'sent', readError ?? undefined)
    } catch (error) {
      console.warn('[schedules] report delivery failed:', messageOf(error))
      await status('failed', messageOf(error))
    }
  }

  /** Reuse the schedule's session unless it is confirmed gone or due to start fresh. */
  private async ensureSession(
    schedule: ScheduleRecord,
    bot: Bot,
    model: ReturnType<typeof resolveModel>,
    title: string,
    directory: string,
    startedAt: number
  ): Promise<ScheduleRunResult> {
    const now = Date.now()
    const existing = schedule.lastSessionID
    // Zero means fresh every run: the run reads only its own prompt, so its
    // cost does not grow with history and a missed cache costs less than
    // resuming a large session. A finite rotation is the middle ground.
    const fresh = startsFresh(schedule, now)
    if (existing && !fresh) {
      const alive = await this.sessionAlive(existing)
      if (alive) {
        return {
          sessionID: existing,
          fresh: false,
          sessionStartedAt: schedule.sessionStartedAt ?? now,
          startedAt
        }
      }
    }
    const session = await this.port.createSession({
      botID: bot.id,
      directory,
      title,
      model
    })
    return { sessionID: session.id, fresh: true, sessionStartedAt: now, startedAt }
  }

  /**
   * A session is reusable unless the server clearly says it is missing. A
   * transient connection error must not silently replace a history.
   */
  private async sessionAlive(sessionID: string): Promise<boolean> {
    try {
      await this.port.messages(sessionID)
      return true
    } catch (error) {
      return !/not found|unknown session|no such session|404/i.test(messageOf(error))
    }
  }
}

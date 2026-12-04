import type {
  CreateScheduleInput,
  Schedule,
  ScheduleRecord,
  UpdateScheduleInput
} from '../../shared/schedule-types'
import { assertCron, nextRunAfter } from './cron'
import type { ScheduleLog } from './log'
import type { SchedulePatch, ScheduleStore } from './registry'
import type { ScheduleRunnerPort } from './runner'
import { SchedulerTicker } from './ticker'

/** Fill the renderer view with notifications from the run log. */
function hydrateViews(
  records: ScheduleRecord[],
  log: ScheduleLog | undefined,
  view: (record: ScheduleRecord) => Schedule
): Schedule[] {
  const notifications = log?.recentNotifications(records.map((record) => record.id))
  return records.map((record) =>
    view(notifications ? { ...record, notifications: notifications.get(record.id) ?? [] } : record)
  )
}

/**
 * The schedule CRUD surface. The run loop lives in `SchedulerTicker`; the
 * facade keeps validation and persistence in one place for IPC and tests.
 */
export class SchedulerService {
  readonly ticker: SchedulerTicker
  private readonly now: () => number

  constructor(
    private readonly store: ScheduleStore,
    runner: ScheduleRunnerPort,
    now: () => number = () => Date.now(),
    private readonly log?: ScheduleLog,
    tickMs?: number
  ) {
    this.now = now
    this.ticker = new SchedulerTicker(store, runner, now, tickMs, log)
  }

  async list(): Promise<Schedule[]> {
    return hydrateViews(await this.store.list(), this.log, (record) => this.ticker.view(record))
  }

  async create(input: CreateScheduleInput): Promise<Schedule> {
    const name = input.name.trim()
    const prompt = input.prompt.trim()
    if (!name || !prompt) throw new Error('Name and prompt are required')
    assertCron(input.cron)
    const record = await this.store.create({
      ...input,
      name,
      prompt,
      cron: input.cron.trim()
    })
    this.ticker.onChanged?.()
    return hydrateViews([record], this.log, (item) => this.ticker.view(item))[0]
  }

  async update(input: UpdateScheduleInput): Promise<Schedule> {
    const current = await this.store.get(input.id)
    const patch: SchedulePatch = {}
    if (input.name !== undefined) {
      const name = input.name.trim()
      if (!name) throw new Error('Name is required')
      patch.name = name
    }
    if (input.prompt !== undefined) {
      const prompt = input.prompt.trim()
      if (!prompt) throw new Error('Prompt is required')
      patch.prompt = prompt
    }
    if (input.botID !== undefined) patch.botID = input.botID
    if (input.projectID !== undefined) patch.projectID = input.projectID
    if (input.reportSessionID !== undefined) {
      patch.reportSessionID = input.reportSessionID
      if (input.reportSessionID === null) {
        patch.reportMode = 'none'
        patch.lastReportStatus = null
        patch.lastReportError = null
      }
    }
    if (input.reportMode !== undefined) {
      patch.reportMode = input.reportMode
      if (input.reportMode === 'none') {
        patch.lastReportStatus = null
        patch.lastReportError = null
      }
    }
    if (input.sessionRotationDays !== undefined) {
      patch.sessionRotationDays = input.sessionRotationDays
    }
    if (input.sessionRetention !== undefined) patch.sessionRetention = input.sessionRetention
    // The schedule's own session belongs to one workspace and one agent; a
    // change to either starts the next run in a fresh session.
    if (
      current &&
      ((input.botID !== undefined && input.botID !== current.botID) ||
        (input.projectID !== undefined && input.projectID !== current.projectID))
    ) {
      if (current.lastSessionID && current.lastSessionID !== current.reportSessionID) {
        patch.retiredSessionIDs = [...current.retiredSessionIDs, current.lastSessionID]
      }
      patch.lastSessionID = null
      patch.sessionStartedAt = null
    }
    if (input.cron !== undefined) {
      assertCron(input.cron)
      patch.cron = input.cron.trim()
    }
    if (input.enabled !== undefined) patch.enabled = input.enabled
    const record = await this.store.update(input.id, patch)
    this.ticker.onChanged?.()
    return hydrateViews([record], this.log, (item) => this.ticker.view(item))[0]
  }

  async remove(id: string, deleteSessions = false): Promise<void> {
    if (deleteSessions) {
      const record = await this.store.get(id)
      if (record) {
        const sessions = [
          ...record.retiredSessionIDs,
          ...(record.lastSessionID ? [record.lastSessionID] : [])
        ].filter((sessionID) => sessionID !== record.reportSessionID)
        if (sessions.length > 0) {
          await this.ticker.prune(sessions)
          this.log?.markSessions(id, sessions, 'pruned', Date.now())
        }
      }
    }
    await this.store.remove(id)
    this.log?.removeSchedule(id)
    this.ticker.onChanged?.()
  }

  /** Detach every schedule from a project, keeping the schedules standalone. */
  async detachProject(projectID: string): Promise<void> {
    const linked = (await this.store.list()).filter((record) => record.projectID === projectID)
    if (linked.length === 0) return
    await Promise.all(
      linked.map((record) =>
        this.store.update(record.id, {
          projectID: null,
          // The old session lives in the project folder; the next standalone
          // run starts in the agent's workspace instead.
          retiredSessionIDs:
            record.lastSessionID && record.lastSessionID !== record.reportSessionID
              ? [...record.retiredSessionIDs, record.lastSessionID]
              : record.retiredSessionIDs,
          lastSessionID: null,
          sessionStartedAt: null
        })
      )
    )
    this.ticker.onChanged?.()
  }

  /** Delete every schedule attached to a project. */
  async removeForProject(projectID: string): Promise<void> {
    const linked = (await this.store.list()).filter((record) => record.projectID === projectID)
    if (linked.length === 0) return
    await Promise.all(linked.map((record) => this.store.remove(record.id)))
    for (const record of linked) this.log?.removeSchedule(record.id)
    this.ticker.onChanged?.()
  }

  /** Start a run now, whether or not the schedule is enabled. */
  async runNow(id: string): Promise<Schedule> {
    const record = await this.store.get(id)
    if (!record) throw new Error('Schedule not found')
    await this.ticker.run(record)
    const next = await this.store.get(id)
    return hydrateViews([next ?? record], this.log, (item) => this.ticker.view(item))[0]
  }

  /** Mark every notification on one schedule as read and return the view. */
  async markNotificationsRead(id: string): Promise<Schedule> {
    const record = await this.store.get(id)
    if (!record) throw new Error('Schedule not found')
    if (this.log) {
      this.log.markNotificationsRead(id, this.now())
    } else {
      const readAt = this.now()
      const notifications = record.notifications.map((entry) =>
        entry.readAt === null ? { ...entry, readAt } : entry
      )
      await this.store.update(id, { notifications })
    }
    const updated = await this.store.get(id)
    this.ticker.onChanged?.()
    return hydrateViews([updated ?? record], this.log, (item) => this.ticker.view(item))[0]
  }

  /** The next occurrence for a cron expression, used by the form preview. */
  next(cron: string): number | null {
    try {
      return nextRunAfter(cron, this.now())
    } catch {
      // An invalid expression is a null preview, not a transport failure.
      return null
    }
  }
}

import type {
  CreateScheduleInput,
  Schedule,
  ScheduleRecord,
  ScheduleRunKind,
  UpdateScheduleInput
} from '../../shared/schedule-types'
import { assertCron } from './cron'
import type { ScheduleLog } from './log'
import type { SchedulePatch, ScheduleStore } from './registry'
import type { ScheduleRunnerPort } from './runner'
import type { ScheduleToolRunnerPort } from './tool-runner'
import { SchedulerTicker } from './ticker'

/** The run mode fields a create or update resolves to. */
interface RunMode {
  runKind: ScheduleRunKind
  botID: string
  prompt: string
  toolID: string | null
  toolVersion: number | null
  toolInput: unknown
}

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

/** Require an agent and prompt in agent mode; a tool and positive pin in tool mode. */
function requireMode(
  runKind: ScheduleRunKind,
  botID: string,
  toolID: string | null,
  toolVersion: number | null,
  prompt: string
): void {
  if (runKind === 'tool') {
    if (!toolID) throw new Error('A tool schedule needs a tool')
    if (!toolVersion || toolVersion <= 0) {
      throw new Error('A tool schedule needs a pinned tool version')
    }
    return
  }
  if (!botID) throw new Error('An agent schedule needs an agent')
  if (!prompt) throw new Error('Prompt is required')
}

/** Resolve the run mode for a new schedule, refusing an incomplete tool or agent mode. */
function createMode(input: CreateScheduleInput): RunMode {
  const runKind = input.runKind ?? 'agent'
  const botID = input.botID ?? ''
  const prompt = (input.prompt ?? '').trim()
  const toolID = runKind === 'tool' ? (input.toolID ?? null) : null
  const toolVersion = runKind === 'tool' ? (input.toolVersion ?? null) : null
  requireMode(runKind, botID, toolID, toolVersion, prompt)
  return {
    runKind,
    botID,
    // A tool schedule has no prompt of its own.
    prompt: runKind === 'tool' ? '' : prompt,
    toolID,
    toolVersion,
    toolInput: runKind === 'tool' ? (input.toolInput ?? null) : null
  }
}

/** Merge a run-mode change onto the current record and onto the patch. */
function applyMode(
  patch: SchedulePatch,
  current: ScheduleRecord | null,
  input: UpdateScheduleInput
): void {
  const runKind = input.runKind ?? current?.runKind ?? 'agent'
  const toolID =
    input.toolID !== undefined
      ? input.toolID
      : runKind === 'tool'
        ? (current?.toolID ?? null)
        : null
  const toolVersion =
    input.toolVersion !== undefined
      ? input.toolVersion
      : runKind === 'tool'
        ? (current?.toolVersion ?? null)
        : null
  const prompt = (input.prompt !== undefined ? input.prompt : (current?.prompt ?? '')).trim()
  const toolInput = input.toolInput !== undefined ? input.toolInput : (current?.toolInput ?? null)
  // A tool run has no agent; a switch back to agent mode must name one again.
  const botID = runKind === 'tool' ? (input.botID ?? '') : (input.botID ?? current?.botID ?? '')
  requireMode(runKind, botID, toolID, toolVersion, prompt)
  patch.runKind = runKind
  patch.botID = botID
  patch.prompt = runKind === 'tool' ? '' : prompt
  patch.toolID = runKind === 'tool' ? toolID : null
  patch.toolVersion = runKind === 'tool' ? toolVersion : null
  patch.toolInput = runKind === 'tool' ? toolInput : null
}

/** Whether the patch moves the schedule to a different run mode or tool. */
function modeRetiresSession(current: ScheduleRecord, patch: SchedulePatch): boolean {
  if (patch.runKind !== undefined && patch.runKind !== (current.runKind ?? 'agent')) return true
  return patch.toolID !== undefined && patch.toolID !== (current.toolID ?? null)
}

/** Retire the current session so the next run cannot reuse another workspace. */
function retireSession(patch: SchedulePatch, current: ScheduleRecord): void {
  if (current.lastSessionID && current.lastSessionID !== current.reportSessionID) {
    patch.retiredSessionIDs = [...current.retiredSessionIDs, current.lastSessionID]
  }
  patch.lastSessionID = null
  patch.sessionStartedAt = null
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
    tickMs?: number,
    toolRunner?: ScheduleToolRunnerPort
  ) {
    this.now = now
    this.ticker = new SchedulerTicker(store, runner, now, tickMs, log, toolRunner)
  }

  async list(): Promise<Schedule[]> {
    return hydrateViews(await this.store.list(), this.log, (record) => this.ticker.view(record))
  }

  /** Enabled tool schedules that reference one tool; paused schedules do not block. */
  async usingTool(toolID: string): Promise<{ id: string; name: string }[]> {
    return (await this.store.list())
      .filter((record) => record.enabled && record.runKind === 'tool' && record.toolID === toolID)
      .map((record) => ({ id: record.id, name: record.name }))
  }

  async create(input: CreateScheduleInput): Promise<Schedule> {
    const name = input.name.trim()
    if (!name) throw new Error('Name is required')
    const mode = createMode(input)
    assertCron(input.cron)
    const record = await this.store.create({
      ...input,
      name,
      ...mode,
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
    applyMode(patch, current, input)
    // The schedule's own session belongs to one workspace, agent and run mode;
    // a change to any of them starts the next run in a fresh session.
    if (
      current &&
      ((input.botID !== undefined && input.botID !== current.botID) ||
        (input.projectID !== undefined && input.projectID !== current.projectID) ||
        modeRetiresSession(current, patch))
    ) {
      retireSession(patch, current)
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

  /** Handle a deleted project: keep its schedules standalone, or delete them. */
  async removeProject(projectID: string, deleteSchedules = false): Promise<void> {
    const linked = (await this.store.list()).filter((record) => record.projectID === projectID)
    if (linked.length === 0) return
    if (deleteSchedules) {
      await Promise.all(linked.map((record) => this.store.remove(record.id)))
      for (const record of linked) this.log?.removeSchedule(record.id)
    } else {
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
    }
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
}

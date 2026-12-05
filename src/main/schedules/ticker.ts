import type { AppEvent } from '../../shared/events'
import type { Schedule, ScheduleNotification, ScheduleRecord } from '../../shared/schedule-types'
import { nextRunAfter } from './cron'
import type { ScheduleLog } from './log'
import type { ScheduleStore } from './registry'
import type { RunRead, ScheduleRunnerPort, ScheduleRunResult } from './runner'
import type { RunWaitResult } from './watcher'

/** How often enabled schedules are checked; cron has minute precision. */
const TICK_MS = 20_000

/** Store sinks for a report: append a notification, then record delivery. */
function reportSinks(
  store: ScheduleStore,
  scheduleID: string,
  log: ScheduleLog | undefined,
  runID: string | undefined,
  notify: () => void
): {
  record: (notification: ScheduleNotification) => Promise<void>
  status: (outcome: 'sent' | 'failed', error?: string) => Promise<void>
} {
  return {
    async record(notification) {
      if (log && runID) log.addNotification(scheduleID, runID, notification)
      else {
        const latest = await store.get(scheduleID)
        if (!latest) return
        await store.update(scheduleID, {
          notifications: [...latest.notifications, notification].slice(-100)
        })
      }
      notify()
    },
    async status(outcome, error) {
      const latest = await store.get(scheduleID)
      if (latest) {
        await store.update(scheduleID, {
          lastReportStatus: outcome,
          lastReportError: error ?? null
        })
      }
      if (log && runID) log.setReportStatus(runID, outcome, error ?? null)
      notify()
    }
  }
}

/** This run's reply and usage, bounded to one line; empty when unreadable. */
async function readRun(runner: ScheduleRunnerPort, result: ScheduleRunResult): Promise<RunRead> {
  try {
    const read = await runner.readRun?.(result.sessionID, result.startedAt)
    if (!read) return { summary: '', usage: null }
    return { ...read, summary: read.summary.replace(/\s+/g, ' ').trim().slice(0, 240) }
  } catch {
    return { summary: '', usage: null }
  }
}

/** Record how a run ended once its session settles; never throw at the caller. */
async function finishRun(
  store: ScheduleStore,
  id: string,
  outcome: RunWaitResult,
  log?: ScheduleLog,
  runID?: string,
  read: RunRead = { summary: '', usage: null }
): Promise<void> {
  const error = outcome === 'timeout' ? 'The run did not finish before it timed out.' : null
  await store
    .update(id, {
      lastStatus: outcome === 'timeout' ? 'failed' : outcome,
      lastError: error
    })
    .catch(() => undefined)
  if (log && runID) log.finishRun(runID, outcome, read.summary, error, read.usage)
}

/** What adopting a started run learned about the schedule's sessions. */
interface Adoption {
  current: ScheduleRecord | null
  sameTarget: boolean
  toPrune: string[]
}

/**
 * Adopt the session a run used: keep rotation history, protect a report
 * target, and persist the new pointers before the run is reported.
 */
async function adoptRun(
  store: ScheduleStore,
  log: ScheduleLog | undefined,
  record: ScheduleRecord,
  result: ScheduleRunResult,
  startedAt: number
): Promise<Adoption> {
  const current = await store.get(record.id)
  const sameTarget =
    current !== null && current.botID === record.botID && current.projectID === record.projectID
  const retention = current?.sessionRetention ?? record.sessionRetention
  const history = sameTarget ? [...record.retiredSessionIDs] : []
  if (
    sameTarget &&
    result.fresh &&
    record.lastSessionID &&
    record.lastSessionID !== result.sessionID
  ) {
    history.push(record.lastSessionID)
    log?.markSessions(record.id, [record.lastSessionID], 'retired', startedAt)
  }
  // A session that is also a report target is user-facing; never prune it.
  const protectedID = current?.reportSessionID
  const prunable = history.filter((sessionID) => sessionID !== protectedID)
  const excess = Math.max(0, prunable.length - retention)
  const toPrune = prunable.slice(0, excess)
  const kept = prunable.slice(excess)
  await store.update(record.id, {
    lastRunAt: startedAt,
    lastStatus: 'started',
    lastSessionID: sameTarget ? result.sessionID : null,
    sessionStartedAt: sameTarget ? result.sessionStartedAt : null,
    ...(sameTarget ? { retiredSessionIDs: kept } : {}),
    lastError: null
  })
  return { current, sameTarget, toPrune }
}

/**
 * The clock and run loop behind the scheduler: a light tick that starts due
 * schedules and a per-schedule overlap guard held until the run finishes.
 */
export class SchedulerTicker {
  /** Called after any list change or run-state change; main wires broadcasts. */
  onChanged: (() => void) | undefined
  private timer: NodeJS.Timeout | null = null
  private ticking = false
  private readonly running = new Set<string>()

  constructor(
    private readonly store: ScheduleStore,
    private readonly runner: ScheduleRunnerPort,
    private readonly now: () => number = () => Date.now(),
    private readonly tickMs = TICK_MS,
    private readonly log?: ScheduleLog
  ) {}

  /** Begin the tick; safe to call twice. */
  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => void this.tick(), this.tickMs)
    this.timer.unref?.()
    void this.tick()
  }

  stop(): void {
    if (!this.timer) return
    clearInterval(this.timer)
    this.timer = null
  }

  /** Pass normalized OpenCode events to run completion tracking. */
  observe(event: AppEvent): void {
    this.runner.observe?.(event)
  }

  /** Start a run now, refusing while this schedule already has one active. */
  async run(record: ScheduleRecord): Promise<void> {
    if (this.running.has(record.id)) throw new Error('This schedule is already running')
    await this.execute(record)
  }

  /** Remove retired sessions and their chat links. */
  async prune(sessionIDs: string[]): Promise<void> {
    await this.runner.prune?.(sessionIDs)
  }

  /** Project a stored record into the live view the renderer reads. */
  view(record: ScheduleRecord, at = this.now()): Schedule {
    let nextRunAt: number | null
    try {
      nextRunAt = nextRunAfter(record.cron, Math.max(record.lastRunAt ?? 0, at))
    } catch {
      nextRunAt = null
    }
    return { ...record, nextRunAt, running: this.running.has(record.id) }
  }

  /** Run every enabled schedule whose next occurrence has passed. */
  async tick(): Promise<void> {
    if (this.ticking) return
    this.ticking = true
    try {
      const now = this.now()
      const records = await this.store.list()
      const due = records.filter(
        (record) => record.enabled && !this.running.has(record.id) && this.isDue(record, now)
      )
      await Promise.allSettled(due.map((record) => this.execute(record)))
    } finally {
      this.ticking = false
    }
  }

  private isDue(record: ScheduleRecord, now: number): boolean {
    try {
      const next = nextRunAfter(record.cron, record.lastRunAt ?? record.createdAt)
      return next !== null && next <= now
    } catch {
      return false
    }
  }

  private async execute(record: ScheduleRecord): Promise<void> {
    if (this.running.has(record.id)) return
    this.running.add(record.id)
    const startedAt = this.now()
    this.onChanged?.()
    let held = false
    try {
      const result = await this.runner.run(record)
      const runID = this.log?.startRun({
        scheduleID: record.id,
        sessionID: result.sessionID,
        startedAt,
        sessionStartedAt: result.sessionStartedAt,
        reportMode: record.reportMode,
        reportTargetID: record.reportSessionID
      })
      const adoption = await adoptRun(this.store, this.log, record, result, startedAt)
      if (adoption.toPrune.length > 0) {
        const pruned = this.runner.prune?.(adoption.toPrune)
        if (pruned) {
          void pruned
            .then(() => this.log?.markSessions(record.id, adoption.toPrune, 'pruned', Date.now()))
            .catch(() => undefined)
        }
      }
      if (adoption.sameTarget) {
        const sinks = reportSinks(this.store, record.id, this.log, runID, () => this.onChanged?.())
        this.runner.report?.(adoption.current ?? record, result, sinks.record, sinks.status)
        // Keep the overlap guard until the run actually finishes, so two runs
        // never share one session and a report cannot read the wrong reply.
        const settled = this.runner.whenSettled?.(result.sessionID)
        if (settled) {
          held = true
          void settled
            .then(async (outcome) => {
              const read =
                outcome === 'timeout'
                  ? { summary: '', usage: null }
                  : await readRun(this.runner, result)
              await finishRun(this.store, record.id, outcome, this.log, runID, read)
            })
            .finally(() => {
              this.running.delete(record.id)
              this.onChanged?.()
            })
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await this.store
        .update(record.id, {
          lastRunAt: startedAt,
          lastStatus: 'failed',
          lastError: message.slice(0, 500)
        })
        .catch(() => undefined)
    } finally {
      if (!held) {
        this.running.delete(record.id)
        this.onChanged?.()
      }
    }
  }
}

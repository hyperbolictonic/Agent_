import type { AppEvent } from '../../shared/events'
import type { Schedule, ScheduleRecord } from '../../shared/schedule-types'
import { nextRunAfter } from './cron'
import type { ScheduleStore } from './registry'
import type { ScheduleRunnerPort } from './runner'

/** How often enabled schedules are checked; cron has minute precision. */
const TICK_MS = 20_000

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
    private readonly tickMs = TICK_MS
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
      // If the agent or project changed while the run was starting, the
      // session belongs to the old target and must not be adopted.
      const current = await this.store.get(record.id)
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
      }
      // A session that is also a report target is user-facing; never prune it.
      const protectedID = current?.reportSessionID
      const prunable = history.filter((sessionID) => sessionID !== protectedID)
      const excess = Math.max(0, prunable.length - retention)
      const toPrune = prunable.slice(0, excess)
      const kept = prunable.slice(excess)
      await this.store.update(record.id, {
        lastRunAt: startedAt,
        lastStatus: 'started',
        lastSessionID: sameTarget ? result.sessionID : null,
        sessionStartedAt: sameTarget ? result.sessionStartedAt : null,
        ...(sameTarget ? { retiredSessionIDs: kept } : {}),
        lastError: null
      })
      if (toPrune.length > 0) {
        void this.runner.prune?.(toPrune)
      }
      if (sameTarget) {
        this.runner.report?.(current ?? record, result, async (notification) => {
          const latest = await this.store.get(record.id)
          if (!latest) return
          await this.store.update(record.id, {
            notifications: [...latest.notifications, notification].slice(-100)
          })
          this.onChanged?.()
        })
        // Keep the overlap guard until the run actually finishes, so two runs
        // never share one session and a report cannot read the wrong reply.
        const settled = this.runner.whenSettled?.(result.sessionID)
        if (settled) {
          held = true
          void settled.finally(() => {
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

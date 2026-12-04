import type { AppEvent } from '../../shared/events'

/** How a scheduled session's run ended. */
export type RunOutcome = 'succeeded' | 'failed' | 'interrupted'

/** What a waiting report learned: an outcome, or that the wait expired. */
export type RunWaitResult = RunOutcome | 'timeout'

interface Waiter {
  resolve: (result: RunWaitResult) => void
  timer: NodeJS.Timeout
}

/** How many already-finished sessions to remember for a race with `wait`. */
const SETTLED_LIMIT = 50

/**
 * Tracks run completion events so a schedule can wait for its own session to
 * finish. Several watchers may wait on one session (the scheduler releases its
 * overlap guard and a report waits for the reply).
 */
export class RunWatcher {
  private readonly waiters = new Map<string, Set<Waiter>>()
  private readonly settled = new Map<string, RunOutcome>()

  /** Forget a stale completion for this session before starting a new run. */
  begin(sessionID: string): void {
    this.settled.delete(sessionID)
  }

  /** Feed one normalized event; the main process calls this for every event. */
  observe(event: AppEvent): void {
    if (event.type !== 'run.status' || event.status === 'running') return
    const waiting = this.waiters.get(event.sessionID)
    if (waiting) {
      this.waiters.delete(event.sessionID)
      for (const waiter of waiting) {
        clearTimeout(waiter.timer)
        waiter.resolve(event.status)
      }
      return
    }
    this.settled.set(event.sessionID, event.status)
    while (this.settled.size > SETTLED_LIMIT) {
      const oldest = this.settled.keys().next().value
      if (oldest === undefined) break
      this.settled.delete(oldest)
    }
  }

  /** Resolve when the session finishes, or with `timeout` after the limit. */
  wait(sessionID: string, timeoutMs: number): Promise<RunWaitResult> {
    const known = this.settled.get(sessionID)
    if (known) {
      // Keep the stored completion until `begin` starts the next run, so the
      // overlap guard and the report can both observe the same result.
      return Promise.resolve(known)
    }
    return new Promise((resolve) => {
      const waiter: Waiter = {
        resolve,
        timer: setTimeout(() => {
          const waiting = this.waiters.get(sessionID)
          waiting?.delete(waiter)
          if (waiting?.size === 0) this.waiters.delete(sessionID)
          resolve('timeout')
        }, timeoutMs)
      }
      waiter.timer.unref?.()
      const waiting = this.waiters.get(sessionID) ?? new Set<Waiter>()
      waiting.add(waiter)
      this.waiters.set(sessionID, waiting)
    })
  }
}

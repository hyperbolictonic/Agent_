import { Cron } from 'croner'

/** A friendly refusal for a cron expression the scheduler cannot run. */
const INVALID = 'Use a five-field cron expression, for example 0 9 * * 1'

/** Parse one five-field cron expression, refusing seconds and other shapes. */
function parseCron(expression: string): Cron {
  const trimmed = expression.trim()
  if (trimmed.split(/\s+/).length !== 5) throw new Error(INVALID)
  try {
    return new Cron(trimmed, { paused: true, mode: '5-part' })
  } catch {
    throw new Error(INVALID)
  }
}

/** Refuse an invalid cron before it is saved. */
export function assertCron(expression: string): void {
  parseCron(expression).stop()
}

/** The next occurrence strictly after `from`, or null when there is none. */
export function nextRunAfter(expression: string, from: number): number | null {
  const job = parseCron(expression)
  try {
    const next = job.nextRun(new Date(from))
    return next ? next.getTime() : null
  } finally {
    job.stop()
  }
}

/** The next run from now, for form previews and list rows. */
export function nextRunFromNow(expression: string, now: number): number | null {
  return nextRunAfter(expression, now)
}

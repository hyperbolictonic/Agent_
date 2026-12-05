import type { ScheduleRecord } from '../../shared/schedule-types'

/** One day in milliseconds, for the rotation window. */
const DAY_MS = 24 * 60 * 60 * 1000

/** The rotation fields a fresh-session decision needs. */
type Rotation = Pick<ScheduleRecord, 'sessionRotationDays' | 'sessionStartedAt'>

/**
 * When to use: decide whether the next run should start a new session. A zero
 * rotation means every run starts fresh, which keeps scheduled spend bounded;
 * null keeps the one session, and a positive value rotates after that many days.
 */
export function startsFresh(schedule: Rotation, now: number): boolean {
  const days = schedule.sessionRotationDays
  if (days === 0) return true
  if (days == null || schedule.sessionStartedAt == null) return false
  return now - schedule.sessionStartedAt >= days * DAY_MS
}

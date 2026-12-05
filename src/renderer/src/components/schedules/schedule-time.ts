import { label } from '../../../../shared/labels'
import type { Schedule } from '../../../../shared/schedule-types'
import { relativeTime } from '@/lib/time'

// The relative clock lives in the shared lib so other features that show
// "last used" or "next run" format it identically. Re-exported here so the
// existing schedule imports keep working.
export { relativeTime, useNow } from '@/lib/time'

/** Absolute local time for tooltips. */
export function absoluteTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString()
}

/** One compact status line for a schedule, as text: run state over next run. */
export function scheduleStatusText(schedule: Schedule, now: number): string {
  if (schedule.running) return label('schedules.status.starting')
  if (!schedule.enabled) return label('schedules.paused')
  if (schedule.nextRunAt != null) {
    return label('schedules.next', { time: relativeTime(schedule.nextRunAt, now) })
  }
  if (schedule.lastStatus) {
    return label('schedules.lastWithoutTime', {
      status: label(`schedules.status.${schedule.lastStatus}`)
    })
  }
  return label('schedules.nextUnavailable')
}

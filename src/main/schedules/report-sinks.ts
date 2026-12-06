import type { ScheduleNotification, ScheduleRecord } from '../../shared/schedule-types'
import type { ScheduleLog } from './log'
import type { ScheduleStore } from './registry'

/** The session a finished run reports to, or null when reporting is off or self. */
export function reportTarget(schedule: ScheduleRecord, exclude?: string | null): string | null {
  const target = schedule.reportSessionID
  if (schedule.reportMode === 'none' || !target || target === exclude) return null
  return target
}

/** Store sinks for a report: append a notification, then record delivery. */
export function reportSinks(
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

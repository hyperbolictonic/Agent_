import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ScheduleNotification } from '../../shared/schedule-types'
import { ScheduleLog } from './log'

const NOW = 1_700_000_000_000

function note(id: string, readAt: number | null = null): ScheduleNotification {
  return {
    id,
    runAt: NOW,
    outcome: 'succeeded',
    summary: `Summary ${id}`,
    targetSessionID: 'target',
    sessionID: 'session',
    readAt
  }
}

function start(log: ScheduleLog, scheduleID = 'schedule') {
  return log.startRun({
    scheduleID,
    sessionID: 'session',
    startedAt: NOW,
    sessionStartedAt: NOW,
    reportMode: 'notify',
    reportTargetID: 'target'
  })
}

describe('ScheduleLog', () => {
  it('records a running row and closes it with a summary', () => {
    const log = new ScheduleLog(':memory:')
    const runID = start(log)

    expect(log.runs('schedule')[0]).toMatchObject({
      id: runID,
      status: 'running',
      finishedAt: null
    })

    log.finishRun(runID, 'succeeded', 'All done.', null)

    expect(log.runs('schedule')[0]).toMatchObject({
      id: runID,
      status: 'succeeded',
      summary: 'All done.',
      finishedAt: expect.any(Number)
    })
  })

  it('keeps the run error apart from a report error', () => {
    const log = new ScheduleLog(':memory:')
    const runID = start(log)

    log.setReportStatus(runID, 'failed', 'Target is gone')
    log.finishRun(runID, 'failed', '', 'Model call failed')

    expect(log.runs('schedule')[0]).toMatchObject({
      error: 'Model call failed',
      reportStatus: 'failed',
      reportError: 'Target is gone'
    })
  })

  it('bounds history to the newest 100 runs', () => {
    const log = new ScheduleLog(':memory:')
    for (let index = 0; index < 105; index += 1) {
      const runID = log.startRun({
        scheduleID: 'schedule',
        sessionID: 'session',
        startedAt: NOW + index,
        sessionStartedAt: NOW,
        reportMode: 'none',
        reportTargetID: null
      })
      log.finishRun(runID, 'succeeded', `Run ${index}`, null)
    }

    const runs = log.runs('schedule')
    expect(runs).toHaveLength(100)
    expect(runs[0].summary).toBe('Run 104')
  })

  it('marks notifications read and groups them by schedule', () => {
    const log = new ScheduleLog(':memory:')
    const runID = start(log)
    log.addNotification('schedule', runID, note('first'))
    log.addNotification('schedule', runID, note('second'))

    expect(log.recentNotifications(['schedule']).get('schedule')).toHaveLength(2)

    log.markNotificationsRead('schedule', NOW + 1)

    const entries = log.recentNotifications(['schedule']).get('schedule') ?? []
    expect(entries.every((entry) => entry.readAt === NOW + 1)).toBe(true)
  })

  it('imports the legacy run and notifications once', () => {
    const folder = mkdtempSync(join(tmpdir(), 'schedule-log-'))
    const legacyFile = join(folder, 'schedules.json')
    writeFileSync(
      legacyFile,
      JSON.stringify({
        version: 1,
        schedules: [
          {
            id: 'legacy',
            lastRunAt: NOW,
            lastStatus: 'succeeded',
            lastSessionID: 'session',
            sessionStartedAt: NOW,
            reportMode: 'notify',
            reportSessionID: 'target',
            lastReportStatus: 'sent',
            notifications: [{ ...note('older'), runAt: NOW - 1000 }]
          }
        ]
      })
    )

    const log = new ScheduleLog(join(folder, 'schedules.db'), legacyFile)
    const runs = log.runs('legacy')

    expect(runs).toHaveLength(2)
    expect(runs.some((run) => run.status === 'succeeded')).toBe(true)
    expect(log.recentNotifications(['legacy']).get('legacy')).toHaveLength(1)
  })

  it('removes every row owned by a deleted schedule', () => {
    const log = new ScheduleLog(':memory:')
    const runID = start(log, 'gone')
    log.addNotification('gone', runID, note('note'))
    start(log, 'kept')

    log.removeSchedule('gone')

    expect(log.runs('gone')).toHaveLength(0)
    expect(log.recentNotifications(['gone']).get('gone')).toBeUndefined()
    expect(log.runs('kept')).toHaveLength(1)
  })
})

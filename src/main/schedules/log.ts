import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import type {
  ReportMode,
  ScheduleNotification,
  ScheduleRun,
  ScheduleRunKind,
  ScheduleRunStatus,
  ScheduleRunUsage
} from '../../shared/schedule-types'
import { openDatabase } from '../storage/sqlite'

/** How many runs and notifications one schedule keeps before the oldest goes. */
const KEEP = 100

const SCHEMA = `
CREATE TABLE IF NOT EXISTS schedule_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS schedule_runs (
  id TEXT PRIMARY KEY,
  scheduleID TEXT NOT NULL,
  sessionID TEXT,
  startedAt INTEGER NOT NULL,
  finishedAt INTEGER,
  status TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'agent',
  toolID TEXT,
  toolVersion INTEGER,
  toolHash TEXT,
  exitCode INTEGER,
  output TEXT,
  cost REAL,
  inputTokens INTEGER,
  outputTokens INTEGER,
  cachedTokens INTEGER,
  reportMode TEXT NOT NULL DEFAULT 'none',
  reportTargetID TEXT,
  reportStatus TEXT,
  reportError TEXT,
  error TEXT
);
CREATE INDEX IF NOT EXISTS schedule_runs_by_schedule
  ON schedule_runs(scheduleID, startedAt DESC);
CREATE TABLE IF NOT EXISTS schedule_notifications (
  id TEXT PRIMARY KEY,
  scheduleID TEXT NOT NULL,
  runID TEXT,
  targetSessionID TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  outcome TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  sessionID TEXT,
  readAt INTEGER
);
CREATE INDEX IF NOT EXISTS schedule_notifications_by_schedule
  ON schedule_notifications(scheduleID, createdAt DESC);
CREATE TABLE IF NOT EXISTS schedule_sessions (
  scheduleID TEXT NOT NULL,
  sessionID TEXT NOT NULL,
  startedAt INTEGER NOT NULL,
  retiredAt INTEGER,
  prunedAt INTEGER,
  PRIMARY KEY (scheduleID, sessionID)
);
`

/** What a started run needs written before it settles. */
export interface RunStart {
  scheduleID: string
  sessionID: string | null
  startedAt: number
  sessionStartedAt: number | null
  reportMode: ReportMode
  reportTargetID: string | null
  /** Omitted means an agent run, matching rows written before tool mode. */
  kind?: ScheduleRunKind
  toolID?: string | null
  toolVersion?: number | null
  toolHash?: string | null
}

/** The persisted run log the scheduler writes and the log dialog reads. */
export class ScheduleLog {
  private readonly db: DatabaseSync

  /**
   * Open the log beside the schedule definitions. On first launch the legacy
   * run fields and notifications in `schedules.json` are imported once, so the
   * transcript-free history starts complete.
   */
  constructor(file: string, legacyFile?: string) {
    this.db = openDatabase(file, SCHEMA)
    migrate(this.db)
    if (legacyFile) importLegacy(this.db, legacyFile)
  }

  /** Write a running row and remember the session it uses. */
  startRun(input: RunStart): string {
    const id = randomUUID()
    this.db
      .prepare(
        `INSERT INTO schedule_runs
          (id, scheduleID, sessionID, startedAt, status, reportMode, reportTargetID,
           kind, toolID, toolVersion, toolHash)
         VALUES (?, ?, ?, ?, 'running', ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.scheduleID,
        input.sessionID,
        input.startedAt,
        input.reportMode,
        input.reportTargetID,
        input.kind ?? 'agent',
        input.toolID ?? null,
        input.toolVersion ?? null,
        input.toolHash ?? null
      )
    if (input.sessionID) {
      this.db
        .prepare(
          `INSERT OR IGNORE INTO schedule_sessions
            (scheduleID, sessionID, startedAt)
           VALUES (?, ?, ?)`
        )
        .run(input.scheduleID, input.sessionID, input.sessionStartedAt ?? input.startedAt)
    }
    return id
  }

  /** Close the run row and bound the history to the latest 100 runs. */
  finishRun(
    id: string,
    status: ScheduleRunStatus,
    summary: string,
    error: string | null,
    usage: ScheduleRunUsage | null = null,
    output: string | null = null,
    exitCode: number | null = null
  ): void {
    this.db
      .prepare(
        `UPDATE schedule_runs
         SET finishedAt = ?, status = ?, summary = ?, error = ?,
             cost = ?, inputTokens = ?, outputTokens = ?, cachedTokens = ?,
             output = ?, exitCode = ?
         WHERE id = ?`
      )
      .run(
        Date.now(),
        status,
        summary,
        error,
        usage?.cost ?? null,
        usage?.inputTokens ?? 0,
        usage?.outputTokens ?? 0,
        usage?.cachedTokens ?? 0,
        output,
        exitCode,
        id
      )
    prune(this.db, 'schedule_runs', 'startedAt')
  }

  /** Record how the finished run reached its report target. */
  setReportStatus(id: string, status: 'sent' | 'failed', error: string | null): void {
    this.db
      .prepare('UPDATE schedule_runs SET reportStatus = ?, reportError = ? WHERE id = ?')
      .run(status, error, id)
  }

  /** Append one notification and bound the schedule's list. */
  addNotification(scheduleID: string, runID: string, entry: ScheduleNotification): void {
    this.db
      .prepare(
        `INSERT INTO schedule_notifications
          (id, scheduleID, runID, targetSessionID, createdAt, outcome, summary, sessionID, readAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.id,
        scheduleID,
        runID,
        entry.targetSessionID,
        entry.runAt,
        entry.outcome,
        entry.summary,
        entry.sessionID,
        entry.readAt
      )
    prune(this.db, 'schedule_notifications', 'createdAt')
  }

  /** Mark every notification on one schedule read. */
  markNotificationsRead(scheduleID: string, readAt: number): void {
    this.db
      .prepare(
        'UPDATE schedule_notifications SET readAt = ? WHERE scheduleID = ? AND readAt IS NULL'
      )
      .run(readAt, scheduleID)
  }

  /** Recent notifications for many schedules, keyed by schedule id, oldest first. */
  recentNotifications(scheduleIDs: string[]): Map<string, ScheduleNotification[]> {
    const result = new Map<string, ScheduleNotification[]>()
    if (scheduleIDs.length === 0) return result
    const placeholders = scheduleIDs.map(() => '?').join(', ')
    const rows = this.db
      .prepare(
        `SELECT * FROM schedule_notifications
         WHERE scheduleID IN (${placeholders})
         ORDER BY createdAt ASC`
      )
      .all(...scheduleIDs) as unknown as NotificationRow[]
    for (const row of rows) {
      const list = result.get(row.scheduleID) ?? []
      list.push(toNotification(row))
      result.set(row.scheduleID, list)
    }
    return result
  }

  /** The newest runs for one schedule. */
  runs(scheduleID: string, limit = KEEP): ScheduleRun[] {
    return (
      this.db
        .prepare(
          `SELECT * FROM schedule_runs
           WHERE scheduleID = ?
           ORDER BY startedAt DESC
           LIMIT ?`
        )
        .all(scheduleID, limit) as unknown as RunRow[]
    ).map(toRun)
  }

  /** Note that sessions were rotated out or their transcripts were pruned. */
  markSessions(
    scheduleID: string,
    sessionIDs: string[],
    state: 'retired' | 'pruned',
    at: number
  ): void {
    const column = state === 'retired' ? 'retiredAt' : 'prunedAt'
    const statement = this.db.prepare(
      `UPDATE schedule_sessions SET ${column} = ? WHERE scheduleID = ? AND sessionID = ?`
    )
    for (const sessionID of sessionIDs) statement.run(at, scheduleID, sessionID)
  }

  /** Remove every row owned by a deleted schedule. */
  removeSchedule(scheduleID: string): void {
    this.db.prepare('DELETE FROM schedule_runs WHERE scheduleID = ?').run(scheduleID)
    this.db.prepare('DELETE FROM schedule_notifications WHERE scheduleID = ?').run(scheduleID)
    this.db.prepare('DELETE FROM schedule_sessions WHERE scheduleID = ?').run(scheduleID)
  }
}

/** Add the run usage and tool columns to a database created before they existed. */
function migrate(db: DatabaseSync): void {
  const columns = new Set(
    (db.prepare('PRAGMA table_info(schedule_runs)').all() as unknown as { name: string }[]).map(
      (column) => column.name
    )
  )
  const additions: Array<[string, string]> = [
    ['cost', 'REAL'],
    ['inputTokens', 'INTEGER'],
    ['outputTokens', 'INTEGER'],
    ['cachedTokens', 'INTEGER'],
    ['kind', "TEXT NOT NULL DEFAULT 'agent'"],
    ['toolID', 'TEXT'],
    ['toolVersion', 'INTEGER'],
    ['toolHash', 'TEXT'],
    ['exitCode', 'INTEGER'],
    ['output', 'TEXT']
  ]
  for (const [name, type] of additions) {
    if (columns.has(name)) continue
    db.exec(`ALTER TABLE schedule_runs ADD COLUMN ${name} ${type}`)
  }
}

/** Delete all but the newest rows for each schedule. */
function prune(db: DatabaseSync, table: string, column: string): void {
  db.exec(
    `DELETE FROM ${table}
     WHERE id NOT IN (
       SELECT id FROM (
         SELECT id, ROW_NUMBER() OVER (
           PARTITION BY scheduleID ORDER BY ${column} DESC
         ) AS position FROM ${table}
       ) WHERE position <= ${KEEP}
     )`
  )
}

/** Copy legacy run fields and notifications exactly once. */
function importLegacy(db: DatabaseSync, file: string): void {
  if (meta(db, 'legacyImport') === '1') return
  let records: LegacyRecord[]
  try {
    const data = JSON.parse(readFileSync(file, 'utf8')) as { schedules?: LegacyRecord[] }
    records = Array.isArray(data.schedules) ? data.schedules : []
  } catch {
    records = []
  }
  db.exec('BEGIN')
  try {
    for (const record of records) importRecord(db, record)
    setMeta(db, 'legacyImport', '1')
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    console.warn('[schedules] could not import the legacy run log:', error)
  }
}

function importRecord(db: DatabaseSync, record: LegacyRecord): void {
  if (record.lastRunAt) {
    const status: ScheduleRunStatus =
      record.lastStatus === 'succeeded'
        ? 'succeeded'
        : record.lastStatus === 'started'
          ? 'interrupted'
          : 'failed'
    db.prepare(
      `INSERT OR IGNORE INTO schedule_runs
        (id, scheduleID, sessionID, startedAt, finishedAt, status, summary,
         reportMode, reportTargetID, reportStatus, reportError, error)
       VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, NULL, ?)`
    ).run(
      `legacy-${record.id}-${record.lastRunAt}`,
      record.id,
      record.lastSessionID ?? null,
      record.lastRunAt,
      record.lastRunAt,
      status,
      record.reportMode ?? 'none',
      record.reportSessionID ?? null,
      record.lastReportStatus ?? null,
      record.lastError ?? null
    )
  }
  for (const entry of record.notifications ?? []) {
    db.prepare(
      `INSERT OR IGNORE INTO schedule_notifications
        (id, scheduleID, targetSessionID, createdAt, outcome, summary, sessionID, readAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entry.id,
      record.id,
      entry.targetSessionID,
      entry.runAt,
      entry.outcome,
      entry.summary,
      entry.sessionID,
      entry.readAt
    )
    if (entry.runAt !== record.lastRunAt) {
      db.prepare(
        `INSERT OR IGNORE INTO schedule_runs
          (id, scheduleID, sessionID, startedAt, finishedAt, status, summary,
           reportMode, reportTargetID, reportStatus)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent')`
      ).run(
        `legacy-note-${entry.id}`,
        record.id,
        entry.sessionID,
        entry.runAt,
        entry.runAt,
        entry.outcome,
        entry.summary,
        record.reportMode ?? 'notify',
        entry.targetSessionID
      )
    }
  }
  if (record.lastSessionID) {
    db.prepare(
      `INSERT OR IGNORE INTO schedule_sessions
        (scheduleID, sessionID, startedAt)
       VALUES (?, ?, ?)`
    ).run(record.id, record.lastSessionID, record.sessionStartedAt ?? record.lastRunAt ?? 0)
  }
}

function meta(db: DatabaseSync, key: string): string | null {
  const row = db.prepare('SELECT value FROM schedule_meta WHERE key = ?').get(key) as
    { value: string } | undefined
  return row?.value ?? null
}

function setMeta(db: DatabaseSync, key: string, value: string): void {
  db.prepare('INSERT OR REPLACE INTO schedule_meta (key, value) VALUES (?, ?)').run(key, value)
}

interface LegacyRecord {
  id: string
  reportMode?: ReportMode
  reportSessionID?: string | null
  lastReportStatus?: 'sent' | 'failed' | null
  notifications?: ScheduleNotification[]
  lastRunAt?: number | null
  lastStatus?: string | null
  lastError?: string | null
  lastSessionID?: string | null
  sessionStartedAt?: number | null
}

interface RunRow {
  id: string
  scheduleID: string
  sessionID: string | null
  startedAt: number
  finishedAt: number | null
  status: ScheduleRunStatus
  summary: string
  kind: ScheduleRunKind | null
  toolID: string | null
  toolVersion: number | null
  toolHash: string | null
  exitCode: number | null
  output: string | null
  cost: number | null
  inputTokens: number | null
  outputTokens: number | null
  cachedTokens: number | null
  reportMode: ReportMode
  reportTargetID: string | null
  reportStatus: 'sent' | 'failed' | null
  reportError: string | null
  error: string | null
}

interface NotificationRow {
  id: string
  scheduleID: string
  targetSessionID: string
  createdAt: number
  outcome: ScheduleNotification['outcome']
  summary: string
  sessionID: string | null
  readAt: number | null
}

function toRun(row: RunRow): ScheduleRun {
  return {
    id: row.id,
    scheduleID: row.scheduleID,
    sessionID: row.sessionID,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    status: row.status,
    summary: row.summary,
    kind: row.kind ?? 'agent',
    toolID: row.toolID ?? null,
    toolVersion: row.toolVersion ?? null,
    toolHash: row.toolHash ?? null,
    exitCode: row.exitCode ?? null,
    output: row.output ?? null,
    usage: toUsage(row),
    reportMode: row.reportMode,
    reportTargetID: row.reportTargetID,
    reportStatus: row.reportStatus,
    reportError: row.reportError,
    error: row.error
  }
}

/** A legacy row has no usage columns; a zero-only run reads as unreported. */
function toUsage(row: RunRow): ScheduleRunUsage | null {
  const cost = row.cost ?? null
  const inputTokens = row.inputTokens ?? 0
  const outputTokens = row.outputTokens ?? 0
  const cachedTokens = row.cachedTokens ?? 0
  if (cost === null && inputTokens === 0 && outputTokens === 0 && cachedTokens === 0) return null
  return { cost, inputTokens, outputTokens, cachedTokens }
}

function toNotification(row: NotificationRow): ScheduleNotification {
  return {
    id: row.id,
    runAt: row.createdAt,
    outcome: row.outcome,
    summary: row.summary,
    targetSessionID: row.targetSessionID,
    sessionID: row.sessionID,
    readAt: row.readAt
  }
}

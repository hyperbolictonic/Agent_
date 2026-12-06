import type { DatabaseSync } from 'node:sqlite'
import type { ScheduleProposal, ScheduleProposalStatus } from '../../shared/schedule-proposal-types'
import { openDatabase } from '../storage/sqlite'

/** The proposal table; the run log owns the rest of `schedules.db`. */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS schedule_proposals (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, botID TEXT NOT NULL,
  runKind TEXT NOT NULL DEFAULT 'agent', toolID TEXT, toolVersion INTEGER, toolInput TEXT,
  projectID TEXT, prompt TEXT NOT NULL, cron TEXT NOT NULL,
  reportSessionID TEXT, reportMode TEXT NOT NULL,
  sessionRotationDays INTEGER, sessionRetention INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '', sessionID TEXT,
  createdAt INTEGER NOT NULL, status TEXT NOT NULL, decidedAt INTEGER
);
CREATE INDEX IF NOT EXISTS schedule_proposals_by_status
  ON schedule_proposals(status, createdAt DESC);
`

/** Columns added after the first tool-schedule proposal shipped. */
const ADDED_COLUMNS: readonly [string, string][] = [
  ['runKind', "TEXT NOT NULL DEFAULT 'agent'"],
  ['toolID', 'TEXT'],
  ['toolVersion', 'INTEGER'],
  ['toolInput', 'TEXT']
]

/** One row as SQLite returns it: toolInput is JSON text, not a value. */
type ProposalRow = Omit<ScheduleProposal, 'toolInput'> & { toolInput: string | null }

/** Add any missing columns to an existing database. */
function ensureColumns(db: DatabaseSync): void {
  const columns = new Set(
    (db.prepare('PRAGMA table_info(schedule_proposals)').all() as unknown as { name: string }[]).map(
      (column) => column.name
    )
  )
  for (const [name, type] of ADDED_COLUMNS) {
    if (!columns.has(name)) db.exec(`ALTER TABLE schedule_proposals ADD COLUMN ${name} ${type}`)
  }
}

/** Decode the tool input, treating a hand-edited invalid value as absent. */
function parseInput(value: string | null): unknown {
  if (value === null) return null
  try {
    return JSON.parse(value) as unknown
  } catch {
    return null
  }
}

/** Shape one row into the shared proposal. */
function toProposal(row: ProposalRow): ScheduleProposal {
  return { ...row, toolInput: parseInput(row.toolInput) }
}

/**
 * The review queue for agent-authored schedules. It shares `schedules.db`
 * through its own WAL connection, so the run log stays under its method cap.
 */
export class ScheduleProposalStore {
  private readonly db: DatabaseSync

  constructor(file: string) {
    this.db = openDatabase(file, SCHEMA)
    ensureColumns(this.db)
  }

  /** Store one proposal exactly as the service validated it. */
  insert(proposal: ScheduleProposal): void {
    this.db
      .prepare(
        `INSERT INTO schedule_proposals
          (id, name, botID, runKind, toolID, toolVersion, toolInput, projectID,
           prompt, cron, reportSessionID, reportMode, sessionRotationDays,
           sessionRetention, reason, sessionID, createdAt, status, decidedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        proposal.id,
        proposal.name,
        proposal.botID,
        proposal.runKind,
        proposal.toolID,
        proposal.toolVersion,
        proposal.toolInput === null || proposal.toolInput === undefined
          ? null
          : JSON.stringify(proposal.toolInput),
        proposal.projectID,
        proposal.prompt,
        proposal.cron,
        proposal.reportSessionID,
        proposal.reportMode,
        proposal.sessionRotationDays,
        proposal.sessionRetention,
        proposal.reason,
        proposal.sessionID,
        proposal.createdAt,
        proposal.status,
        proposal.decidedAt
      )
  }

  /** Proposals newest first, filtered by status when one is given. */
  list(status?: ScheduleProposalStatus): ScheduleProposal[] {
    const rows = status
      ? this.db
          .prepare(
            `SELECT * FROM schedule_proposals
             WHERE status = ? ORDER BY createdAt DESC, id DESC`
          )
          .all(status)
      : this.db.prepare('SELECT * FROM schedule_proposals ORDER BY createdAt DESC, id DESC').all()
    return (rows as unknown as ProposalRow[]).map(toProposal)
  }

  /** One proposal, or null when the id is unknown. */
  get(id: string): ScheduleProposal | null {
    const row = this.db.prepare('SELECT * FROM schedule_proposals WHERE id = ?').get(id) as
      ProposalRow | undefined
    return row ? toProposal(row) : null
  }

  /** Record a decision without touching the request the reviewer read. */
  setStatus(id: string, status: ScheduleProposalStatus, decidedAt: number): void {
    this.db
      .prepare('UPDATE schedule_proposals SET status = ?, decidedAt = ? WHERE id = ?')
      .run(status, decidedAt, id)
  }

  /** Move a pending tool proposal onto a new pin without changing anything else. */
  setToolVersion(id: string, toolVersion: number): void {
    this.db
      .prepare('UPDATE schedule_proposals SET toolVersion = ? WHERE id = ?')
      .run(toolVersion, id)
  }
}

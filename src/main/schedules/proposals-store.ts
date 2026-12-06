import type { DatabaseSync } from 'node:sqlite'
import type { ScheduleProposal, ScheduleProposalStatus } from '../../shared/schedule-proposal-types'
import { openDatabase } from '../storage/sqlite'

/** The proposal table; the run log owns the rest of `schedules.db`. */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS schedule_proposals (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, botID TEXT NOT NULL,
  projectID TEXT, prompt TEXT NOT NULL, cron TEXT NOT NULL,
  reportSessionID TEXT, reportMode TEXT NOT NULL,
  sessionRotationDays INTEGER, sessionRetention INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '', sessionID TEXT,
  createdAt INTEGER NOT NULL, status TEXT NOT NULL, decidedAt INTEGER
);
CREATE INDEX IF NOT EXISTS schedule_proposals_by_status
  ON schedule_proposals(status, createdAt DESC);
`

/** One stored row has exactly the shared shape; SQLite returns its columns. */
type ProposalRow = ScheduleProposal

/**
 * The review queue for agent-authored schedules. It shares `schedules.db`
 * through its own WAL connection, so the run log stays under its method cap.
 */
export class ScheduleProposalStore {
  private readonly db: DatabaseSync

  constructor(file: string) {
    this.db = openDatabase(file, SCHEMA)
  }

  /** Store one proposal exactly as the service validated it. */
  insert(proposal: ScheduleProposal): void {
    this.db
      .prepare(
        `INSERT INTO schedule_proposals
          (id, name, botID, projectID, prompt, cron, reportSessionID, reportMode,
           sessionRotationDays, sessionRetention, reason, sessionID, createdAt,
           status, decidedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        proposal.id,
        proposal.name,
        proposal.botID,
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
    return rows as unknown as ProposalRow[]
  }

  /** One proposal, or null when the id is unknown. */
  get(id: string): ScheduleProposal | null {
    const row = this.db.prepare('SELECT * FROM schedule_proposals WHERE id = ?').get(id) as
      ProposalRow | undefined
    return row ?? null
  }

  /** Record a decision without touching the request the reviewer read. */
  setStatus(id: string, status: ScheduleProposalStatus, decidedAt: number): void {
    this.db
      .prepare('UPDATE schedule_proposals SET status = ?, decidedAt = ? WHERE id = ?')
      .run(status, decidedAt, id)
  }
}

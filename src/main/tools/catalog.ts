import type { DatabaseSync } from 'node:sqlite'
import { openDatabase } from '../storage/sqlite'
import type {
  ToolManifest,
  ToolProposal,
  ToolProposalStatus,
  ToolProposalSummary,
  ToolRunResult,
  ToolUsage,
  ToolVerdict
} from '../../shared/tool-types'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tools (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
  category TEXT NOT NULL, tags TEXT NOT NULL, runtime TEXT NOT NULL,
  entry TEXT NOT NULL, version INTEGER NOT NULL, hash TEXT NOT NULL,
  archivedAt INTEGER, updatedAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tool_usage (
  id TEXT PRIMARY KEY, calls INTEGER NOT NULL DEFAULT 0,
  successes INTEGER NOT NULL DEFAULT 0, failures INTEGER NOT NULL DEFAULT 0,
  lastUsedAt INTEGER, totalDurationMs INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tool_decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, task TEXT NOT NULL, verdict TEXT NOT NULL,
  candidateID TEXT, score REAL, reason TEXT, createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tool_proposals (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, toolID TEXT NOT NULL,
  baseVersion INTEGER, name TEXT NOT NULL, description TEXT NOT NULL,
  category TEXT NOT NULL, tags TEXT NOT NULL, runtime TEXT NOT NULL,
  entry TEXT NOT NULL, inputs TEXT NOT NULL, output TEXT NOT NULL,
  code TEXT NOT NULL, reason TEXT, verdict TEXT NOT NULL,
  candidateID TEXT, score REAL, sessionID TEXT,
  createdAt INTEGER NOT NULL, status TEXT NOT NULL,
  decidedAt INTEGER
);
CREATE INDEX IF NOT EXISTS tool_proposals_by_status
  ON tool_proposals(status, createdAt DESC);
`

/** One recorded reuse decision, for the audit trail. */
export interface ToolDecisionRecord {
  id: number
  task: string
  verdict: ToolVerdict
  candidateID: string | null
  score: number | null
  reason: string | null
  createdAt: number
}

/** A reuse decision to store alongside a created tool. */
export interface ToolDecisionInput {
  task: string
  verdict: ToolVerdict
  candidateID?: string | null
  score?: number | null
  reason?: string | null
}

/** A usage row as SQLite returns it. */
interface UsageRow {
  calls: number
  successes: number
  failures: number
  lastUsedAt: number | null
  totalDurationMs: number
}

/** The proposal columns shared by the full row and the code-free list row. */
interface ProposalBaseRow {
  id: string
  kind: string
  toolID: string
  baseVersion: number | null
  name: string
  description: string
  category: string
  tags: string
  runtime: string
  entry: string
  inputs: string
  output: string
  reason: string | null
  verdict: string
  candidateID: string | null
  score: number | null
  sessionID: string | null
  createdAt: number
  status: string
  decidedAt: number | null
}

/** A full proposal row, including the code the detail view reviews. */
interface ProposalRow extends ProposalBaseRow {
  code: string
}

/** A list row carrying the code's byte size instead of the code itself. */
interface ProposalSummaryRow extends ProposalBaseRow {
  codeBytes: number
}

/** The code-free columns plus the code's UTF-8 size, for list queries. */
const PROPOSAL_SUMMARY_COLUMNS = `
  id, kind, toolID, baseVersion, name, description, category, tags, runtime, entry,
  inputs, output, reason, verdict, candidateID, score, sessionID, createdAt, status,
  decidedAt, LENGTH(CAST(code AS BLOB)) AS codeBytes
`

/** Convert a stored counter row into the shared usage shape. */
function toUsage(row: UsageRow): ToolUsage {
  return {
    calls: row.calls,
    successes: row.successes,
    failures: row.failures,
    lastUsedAt: row.lastUsedAt,
    avgDurationMs: row.calls > 0 ? row.totalDurationMs / row.calls : 0
  }
}

/** Remove catalog rows whose tool no longer exists on disk, leaving usage intact. */
function pruneTools(db: DatabaseSync, ids: string[]): void {
  if (ids.length === 0) {
    db.exec('DELETE FROM tools')
    return
  }
  const placeholders = ids.map(() => '?').join(', ')
  db.prepare(`DELETE FROM tools WHERE id NOT IN (${placeholders})`).run(...ids)
}

/** Parse the JSON columns every proposal row shares. */
function proposalFields(row: ProposalBaseRow): Omit<ToolProposal, 'code'> {
  return {
    id: row.id,
    kind: row.kind as ToolProposal['kind'],
    toolID: row.toolID,
    baseVersion: row.baseVersion,
    name: row.name,
    description: row.description,
    category: row.category,
    tags: JSON.parse(row.tags) as string[],
    runtime: row.runtime as ToolProposal['runtime'],
    entry: row.entry,
    inputs: JSON.parse(row.inputs) as ToolManifest['inputs'],
    output: row.output as ToolManifest['output'],
    reason: row.reason,
    verdict: row.verdict as ToolVerdict,
    candidateID: row.candidateID,
    score: row.score,
    sessionID: row.sessionID,
    createdAt: row.createdAt,
    status: row.status as ToolProposalStatus,
    decidedAt: row.decidedAt
  }
}

/** A full proposal, code included. */
function toProposal(row: ProposalRow): ToolProposal {
  return { ...proposalFields(row), code: row.code }
}

/** A list row, code replaced by its byte size. */
function toProposalSummary(row: ProposalSummaryRow): ToolProposalSummary {
  return { ...proposalFields(row), codeBytes: row.codeBytes }
}

/** The SQLite connection, schema and close shared by the catalog's tables. */
class ToolCatalogStore {
  protected readonly db: DatabaseSync

  constructor(file: string) {
    this.db = openDatabase(file, SCHEMA)
  }

  /** Release the database handle. */
  close(): void {
    this.db.close()
  }
}

/** The review queue: proposals are stored until a person approves or rejects them. */
class ToolProposalCatalog extends ToolCatalogStore {
  /** Store one proposal exactly as the service decided it. */
  insertProposal(proposal: ToolProposal): void {
    this.db
      .prepare(
        `INSERT INTO tool_proposals
          (id, kind, toolID, baseVersion, name, description, category, tags, runtime,
           entry, inputs, output, code, reason, verdict, candidateID, score, sessionID,
           createdAt, status, decidedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        proposal.id,
        proposal.kind,
        proposal.toolID,
        proposal.baseVersion,
        proposal.name,
        proposal.description,
        proposal.category,
        JSON.stringify(proposal.tags),
        proposal.runtime,
        proposal.entry,
        JSON.stringify(proposal.inputs),
        proposal.output,
        proposal.code,
        proposal.reason,
        proposal.verdict,
        proposal.candidateID,
        proposal.score,
        proposal.sessionID,
        proposal.createdAt,
        proposal.status,
        proposal.decidedAt
      )
  }

  /** Proposals newest first, filtered by status when one is given, never carrying code. */
  proposals(status?: ToolProposalStatus): ToolProposalSummary[] {
    const rows = status
      ? this.db
          .prepare(
            `SELECT ${PROPOSAL_SUMMARY_COLUMNS} FROM tool_proposals
             WHERE status = ? ORDER BY createdAt DESC, id DESC`
          )
          .all(status)
      : this.db
          .prepare(
            `SELECT ${PROPOSAL_SUMMARY_COLUMNS} FROM tool_proposals
             ORDER BY createdAt DESC, id DESC`
          )
          .all()
    return (rows as unknown as ProposalSummaryRow[]).map(toProposalSummary)
  }

  /** One proposal with its code, or null when the id is unknown. */
  proposal(id: string): ToolProposal | null {
    const row = this.db
      .prepare(
        `SELECT id, kind, toolID, baseVersion, name, description, category, tags, runtime,
                entry, inputs, output, code, reason, verdict, candidateID, score, sessionID,
                createdAt, status, decidedAt
         FROM tool_proposals WHERE id = ?`
      )
      .get(id) as unknown as ProposalRow | undefined
    return row ? toProposal(row) : null
  }

  /** Record a decision without touching the proposal's stored code. */
  setProposalStatus(id: string, status: ToolProposalStatus, decidedAt: number): void {
    this.db
      .prepare(`UPDATE tool_proposals SET status = ?, decidedAt = ? WHERE id = ?`)
      .run(status, decidedAt, id)
  }
}

/**
 * The SQLite catalog beside the tool folders: whose manifests are on disk, how
 * often each tool ran, why a tool was created despite a close match, and which
 * agent-authored tools are waiting for review. The manifest files stay
 * authoritative; this is a queryable mirror plus counters and the review queue.
 */
export class ToolCatalog extends ToolProposalCatalog {
  constructor(
    file: string,
    private readonly now: () => number = () => Date.now()
  ) {
    super(file)
  }

  /** Mirror every manifest on disk and drop rows for tools that are gone. */
  sync(manifests: ToolManifest[]): void {
    const upsert = this.db.prepare(`
      INSERT INTO tools
        (id, name, description, category, tags, runtime, entry, version, hash, archivedAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        category = excluded.category,
        tags = excluded.tags,
        runtime = excluded.runtime,
        entry = excluded.entry,
        version = excluded.version,
        hash = excluded.hash,
        archivedAt = excluded.archivedAt,
        updatedAt = excluded.updatedAt
    `)
    this.db.exec('BEGIN')
    try {
      for (const manifest of manifests) {
        upsert.run(
          manifest.id,
          manifest.name,
          manifest.description,
          manifest.category,
          JSON.stringify(manifest.tags),
          manifest.runtime,
          manifest.entry,
          manifest.version,
          manifest.hash,
          manifest.archivedAt,
          manifest.updatedAt
        )
      }
      pruneTools(
        this.db,
        manifests.map((manifest) => manifest.id)
      )
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  /** One tool's counters, or null when it has never run. */
  usage(id: string): ToolUsage | null {
    const row = this.db
      .prepare(
        `SELECT calls, successes, failures, lastUsedAt, totalDurationMs
         FROM tool_usage WHERE id = ?`
      )
      .get(id) as unknown as UsageRow | undefined
    return row ? toUsage(row) : null
  }

  /** Every tool's counters, keyed by id, so a listing costs one query. */
  usageAll(): Map<string, ToolUsage> {
    const rows = this.db
      .prepare(`SELECT id, calls, successes, failures, lastUsedAt, totalDurationMs FROM tool_usage`)
      .all() as unknown as (UsageRow & { id: string })[]
    return new Map(rows.map((row) => [row.id, toUsage(row)]))
  }

  /** Count one finished run, successful or not, and accumulate its duration. */
  recordRun(result: ToolRunResult): void {
    this.db
      .prepare(
        `INSERT INTO tool_usage (id, calls, successes, failures, lastUsedAt, totalDurationMs)
         VALUES (?, 1, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           calls = tool_usage.calls + 1,
           successes = tool_usage.successes + excluded.successes,
           failures = tool_usage.failures + excluded.failures,
           lastUsedAt = excluded.lastUsedAt,
           totalDurationMs = tool_usage.totalDurationMs + excluded.totalDurationMs`
      )
      .run(result.toolID, result.ok ? 1 : 0, result.ok ? 0 : 1, result.startedAt, result.durationMs)
  }

  /** Store the reuse verdict and override reason behind a created tool. */
  recordDecision(decision: ToolDecisionInput): void {
    this.db
      .prepare(
        `INSERT INTO tool_decisions (task, verdict, candidateID, score, reason, createdAt)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        decision.task,
        decision.verdict,
        decision.candidateID ?? null,
        decision.score ?? null,
        decision.reason ?? null,
        this.now()
      )
  }

  /** Every decision, oldest first, for tests and the future audit view. */
  decisions(): ToolDecisionRecord[] {
    return this.db
      .prepare(
        `SELECT id, task, verdict, candidateID, score, reason, createdAt
         FROM tool_decisions ORDER BY createdAt ASC, id ASC`
      )
      .all() as unknown as ToolDecisionRecord[]
  }
}

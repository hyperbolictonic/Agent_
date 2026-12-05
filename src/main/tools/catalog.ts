import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ToolManifest, ToolRunResult, ToolUsage, ToolVerdict } from '../../shared/tool-types'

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

/**
 * The SQLite catalog beside the tool folders: whose manifests are on disk, how
 * often each tool ran, and why a tool was created despite a close match. The
 * manifest files stay authoritative; this is a queryable mirror plus counters.
 */
export class ToolCatalog {
  private readonly db: DatabaseSync

  constructor(
    file: string,
    private readonly now: () => number = () => Date.now()
  ) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
    this.db = new DatabaseSync(file)
    this.db.exec('PRAGMA journal_mode = WAL;')
    this.db.exec(SCHEMA)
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
      .prepare(
        `SELECT id, calls, successes, failures, lastUsedAt, totalDurationMs FROM tool_usage`
      )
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
      .run(
        result.toolID,
        result.ok ? 1 : 0,
        result.ok ? 0 : 1,
        result.startedAt,
        result.durationMs
      )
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

  /** Release the database handle. */
  close(): void {
    this.db.close()
  }
}

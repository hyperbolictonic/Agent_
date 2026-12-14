import type { SessionFork, SessionForkMode } from '../../shared/fork-types'
import { JsonStore } from '../storage/json-store'

/** The shape persisted to the fork-link file. */
interface ForkData {
  version: 1
  forks: SessionFork[]
}

/** Whether a stored value is one of the modes this app knows. */
function isMode(value: unknown): value is SessionForkMode {
  return value === 'history' || value === 'briefing'
}

/** Whether one parsed row is a complete fork link. */
function isFork(value: unknown): value is SessionFork {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Record<string, unknown>
  return (
    typeof row.forkID === 'string' &&
    row.forkID.length > 0 &&
    typeof row.sourceID === 'string' &&
    row.sourceID.length > 0 &&
    isMode(row.mode) &&
    typeof row.createdAt === 'number' &&
    Number.isFinite(row.createdAt)
  )
}

/** Keep the readable rows, so one hand-edited entry cannot empty the file. */
function readForks(value: unknown): SessionFork[] {
  if (typeof value !== 'object' || value === null) return []
  const forks = (value as { forks?: unknown }).forks
  return Array.isArray(forks) ? forks.filter(isFork) : []
}

/**
 * Persist the app-owned link from each fork back to its source. OpenCode answers
 * a fork with no parent, so without this record a fork cannot report back to or
 * be found from the session it copied. It stores only ids, modes and timestamps.
 */
export class SessionForkStore {
  private readonly store: JsonStore<ForkData>
  private queue: Promise<unknown> = Promise.resolve()

  constructor(file: string) {
    this.store = new JsonStore(file, () => ({ version: 1, forks: [] }))
  }

  /** Every recorded fork link, in the order recorded. */
  async list(): Promise<SessionFork[]> {
    return readForks(await this.store.read())
  }

  /** Record a fork, replacing any earlier link with the same fork id. */
  async record(fork: SessionFork): Promise<void> {
    await this.mutate((forks) => [...forks.filter((row) => row.forkID !== fork.forkID), fork])
  }

  /** Remove one fork's link, leaving every other fork untouched. */
  async forget(forkID: string): Promise<void> {
    await this.mutate((forks) => forks.filter((row) => row.forkID !== forkID))
  }

  /** Every fork copied from one source session. */
  async forSource(sourceID: string): Promise<SessionFork[]> {
    return (await this.list()).filter((fork) => fork.sourceID === sourceID)
  }

  /** The session a fork was copied from, or null when it has no link. */
  async sourceOf(forkID: string): Promise<string | null> {
    return (await this.list()).find((fork) => fork.forkID === forkID)?.sourceID ?? null
  }

  /**
   * Run one read-modify-write at a time, so two callers in this app cannot
   * clobber each other. The queue orders writers inside this process only: the
   * file belongs to one app instance, and a second instance pointed at the same
   * file is not a supported writer. `JsonStore.write` swaps a temp file into
   * place, so a reader never sees a half-written file, but of two racing writers
   * the last one still wins.
   */
  private mutate(change: (forks: SessionFork[]) => SessionFork[]): Promise<void> {
    const next = this.queue.then(async () => {
      const forks = readForks(await this.store.read())
      await this.store.write({ version: 1, forks: change(forks) })
    })
    this.queue = next.catch(() => undefined)
    return next
  }
}

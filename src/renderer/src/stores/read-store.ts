import { create } from 'zustand'

const READS_KEY = 'agent.session-reads'
const MAX_ENTRIES = 200

interface StoredReads {
  lastReadAt?: Record<string, number>
  finishedAt?: Record<string, number>
}

function prune(entries: Record<string, number>): Record<string, number> {
  const pairs = Object.entries(entries).sort((left, right) => right[1] - left[1])
  return Object.fromEntries(pairs.slice(0, MAX_ENTRIES))
}

function persist(lastReadAt: Record<string, number>, finishedAt: Record<string, number>): void {
  try {
    window.localStorage.setItem(READS_KEY, JSON.stringify({ lastReadAt, finishedAt }))
  } catch {
    // Read state still works for this run without local storage.
  }
}

/** When each session was last opened and when its last run finished. */
export const useReadStore = create<{
  lastReadAt: Record<string, number>
  finishedAt: Record<string, number>
  load(): void
  markRead(sessionID: string): void
  finish(sessionID: string): void
  forget(sessionID: string): void
}>()((set, get) => ({
  lastReadAt: {},
  finishedAt: {},

  load() {
    try {
      const raw = window.localStorage.getItem(READS_KEY)
      if (!raw) return
      const stored = JSON.parse(raw) as StoredReads
      set({ lastReadAt: stored.lastReadAt ?? {}, finishedAt: stored.finishedAt ?? {} })
    } catch {
      // A corrupt entry falls back to everything unread.
    }
  },

  markRead(sessionID) {
    const lastReadAt = { ...get().lastReadAt, [sessionID]: Date.now() }
    const finishedAt = get().finishedAt
    set({ lastReadAt })
    persist(lastReadAt, finishedAt)
  },

  finish(sessionID) {
    const finishedAt = prune({ ...get().finishedAt, [sessionID]: Date.now() })
    const lastReadAt = prune(get().lastReadAt)
    set({ finishedAt, lastReadAt })
    persist(lastReadAt, finishedAt)
  },

  forget(sessionID) {
    const lastReadAt = { ...get().lastReadAt }
    const finishedAt = { ...get().finishedAt }
    delete lastReadAt[sessionID]
    delete finishedAt[sessionID]
    set({ lastReadAt, finishedAt })
    persist(lastReadAt, finishedAt)
  }
}))

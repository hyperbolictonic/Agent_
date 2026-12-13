/** How a fork's history was prepared before the caller received it. */
export type SessionForkMode = 'history' | 'briefing'

/**
 * A created fork and the mode that actually applies. It can differ from the
 * requested mode when a briefing could not be summarised and fell back to history.
 */
export interface CreatedFork {
  id: string
  title: string
  mode: SessionForkMode
}

/**
 * The app-owned link from a fork back to the session it was copied from.
 * OpenCode gives a fork no parent, so this record is the only provenance.
 */
export interface SessionFork {
  forkID: string
  sourceID: string
  mode: SessionForkMode
  createdAt: number
}

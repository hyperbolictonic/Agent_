import { create } from 'zustand'

/**
 * Unsent composer text per session, kept for this app run only.
 * Switching session remounts the composer, so the draft is what it reads back.
 */
interface DraftState {
  drafts: Record<string, string>

  /** Store what is in the composer. Empty text drops the entry. */
  setDraft(sessionID: string, text: string): void
}

/** The text a composer should start with; no entry reads as empty. */
export function draftText(
  drafts: Record<string, string>,
  sessionID: string | null | undefined
): string {
  if (!sessionID) return ''
  return drafts[sessionID] ?? ''
}

/** Composer drafts, keyed by session id. Ephemeral: not persisted or sent anywhere. */
export const useDraftStore = create<DraftState>()((set, get) => ({
  drafts: {},

  setDraft(sessionID, text) {
    if (!sessionID) return
    const current = get().drafts[sessionID]
    if (text ? current === text : current === undefined) return
    const drafts = { ...get().drafts }
    if (text) drafts[sessionID] = text
    else delete drafts[sessionID]
    set({ drafts })
  }
}))

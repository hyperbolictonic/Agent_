import { create } from 'zustand'

/**
 * A Back-to-parent request waiting for the parent's transcript to settle. The
 * token orders overlapping requests: only the newest may scroll or select.
 */
export interface AnchorRequest {
  parentID: string
  childID: string
  token: number
}

interface SessionTabsState {
  anchor: AnchorRequest | null
  /** Whether the last reveal reached its turn; cleared with each new request. */
  anchorOutcome: boolean | null

  /** Queue a reveal of the turn that spawned `childID`; the newest request wins. */
  requestAnchor(parentID: string, childID: string): number
  /** Take the request for `token`, clearing it; null when it was already superseded. */
  consumeAnchor(token: number): AnchorRequest | null
  /** Consume the request and record whether its turn was reached. */
  settleAnchor(token: number, reached: boolean): void
  /** Drop any pending request, so a stale one cannot move a later visit. */
  cancelAnchor(): void
}

/** Orders anchor requests for this app run; only the newest is ever acted on. */
let anchorSequence = 0

/**
 * The one pending Back-to-parent reveal the chat pane is working through. The
 * conversation strip derives its chips from the session list, so nothing about
 * which tabs are open is stored here.
 */
export const useSessionTabsStore = create<SessionTabsState>()((set, get) => ({
  /** The pending reveal, if any; see `requestAnchor`. */
  anchor: null,
  anchorOutcome: null,

  requestAnchor(parentID, childID) {
    anchorSequence += 1
    set({ anchor: { parentID, childID, token: anchorSequence }, anchorOutcome: null })
    return anchorSequence
  },

  consumeAnchor(token) {
    const anchor = get().anchor
    if (!anchor || anchor.token !== token) return null
    set({ anchor: null })
    return anchor
  },

  settleAnchor(token, reached) {
    if (!get().consumeAnchor(token)) return
    set({ anchorOutcome: reached })
  },

  cancelAnchor() {
    if (!get().anchor && get().anchorOutcome === null) return
    set({ anchor: null, anchorOutcome: null })
  }
}))

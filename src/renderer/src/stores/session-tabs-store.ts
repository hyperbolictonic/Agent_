import { create } from 'zustand'
import type { SessionSummary } from '../../../shared/types'
import { sessionAncestorIDs } from './session-ancestors'

/** Ordered session ids per workspace; the first id is the workspace's main tab. */
export type SessionTabGroups = Record<string, string[]>

/** The groups and selection after reconciling them with a fresh session list. */
export interface TabRecovery {
  groups: SessionTabGroups
  active: string | null
  /** True when the previous active session was no longer listed. */
  lost: boolean
}

/**
 * A Back-to-parent request waiting for the parent's transcript to settle. The
 * token orders overlapping requests: only the newest may scroll or select.
 */
export interface AnchorRequest {
  parentID: string
  childID: string
  token: number
}

/** The workspace holding a session: the group that lists it, else its resolved root. */
export function workspaceOf(
  groups: SessionTabGroups,
  sessions: SessionSummary[],
  sessionID: string
): string {
  const held = Object.keys(groups).find((rootID) => groups[rootID].includes(sessionID))
  if (held) return held
  return sessionAncestorIDs(sessions, sessionID)[0] ?? sessionID
}

/**
 * The tabs a session's workspace shows, main first. A session with no group yet
 * reads as its own main tab, which is what a leaf session looks like.
 */
export function tabsForSession(
  groups: SessionTabGroups,
  sessions: SessionSummary[],
  sessionID: string
): string[] {
  const rootID = workspaceOf(groups, sessions, sessionID)
  return groups[rootID] ?? [rootID]
}

/**
 * Open a session as the last tab of its root's workspace. The root becomes the
 * main tab and existing tabs keep their opening order.
 */
export function openSessionTab(
  groups: SessionTabGroups,
  sessions: SessionSummary[],
  sessionID: string
): SessionTabGroups {
  const rootID = workspaceOf(groups, sessions, sessionID)
  const ids = groups[rootID]
  if (!ids) {
    return { ...groups, [rootID]: rootID === sessionID ? [rootID] : [rootID, sessionID] }
  }
  if (ids.includes(sessionID)) return groups
  return { ...groups, [rootID]: [...ids, sessionID] }
}

/** Remove one session from whichever workspace lists it, main tab included. */
function withoutSession(groups: SessionTabGroups, sessionID: string): SessionTabGroups {
  let changed = false
  const next: SessionTabGroups = {}
  for (const [rootID, ids] of Object.entries(groups)) {
    if (!ids.includes(sessionID)) {
      next[rootID] = ids
      continue
    }
    changed = true
    const kept = ids.filter((id) => id !== sessionID)
    if (kept.length > 0) next[rootID] = kept
  }
  return changed ? next : groups
}

/** Close a child tab. The main tab is pinned, so a close at index 0 is a no-op. */
export function closeSessionTab(groups: SessionTabGroups, sessionID: string): SessionTabGroups {
  const rootID = Object.keys(groups).find((key) => groups[key].includes(sessionID))
  if (!rootID) return groups
  const ids = groups[rootID]
  if (ids.indexOf(sessionID) <= 0) return groups
  return withoutSession(groups, sessionID)
}

/**
 * The tab to select after one goes away: the nearest surviving tab to its
 * left, then the main tab, then any survivor. `alive` filters tabs whose
 * session has disappeared from the list.
 */
export function tabNeighbour(ids: string[], sessionID: string, alive?: Set<string>): string | null {
  const survives = (id: string): boolean => !alive || alive.has(id)
  const index = ids.indexOf(sessionID)
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    if (survives(ids[cursor])) return ids[cursor]
  }
  const main = ids[0]
  if (main && main !== sessionID && survives(main)) return main
  return ids.find((id) => id !== sessionID && survives(id)) ?? null
}

/** Drop every tab whose session is gone; a group keeps its key while children remain. */
function pruneGroups(groups: SessionTabGroups, alive: Set<string>): SessionTabGroups {
  let changed = false
  const next: SessionTabGroups = {}
  for (const [rootID, ids] of Object.entries(groups)) {
    const kept = ids.filter((id) => alive.has(id))
    if (kept.length === ids.length) {
      next[rootID] = ids
      continue
    }
    changed = true
    if (kept.length > 0) next[rootID] = kept
  }
  return changed ? next : groups
}

/**
 * Reconcile the groups with a listed session set. A vanished active tab falls
 * back to its left neighbour; surviving children stay tabs even when their
 * parent was the vanished one.
 */
export function recoverTabs(
  groups: SessionTabGroups,
  sessions: SessionSummary[],
  active: string | null
): TabRecovery {
  const alive = new Set(sessions.map((session) => session.id))
  const lost = active !== null && !alive.has(active)
  const nextActive =
    lost && active ? tabNeighbour(tabsForSession(groups, sessions, active), active, alive) : active
  return { groups: pruneGroups(groups, alive), active: nextActive, lost }
}

interface SessionTabsState {
  groups: SessionTabGroups
  anchor: AnchorRequest | null
  /** Whether the last reveal reached its turn; cleared with each new request. */
  anchorOutcome: boolean | null

  /** Open a session in its root's workspace; idempotent and order preserving. */
  open(sessionID: string, sessions: SessionSummary[]): void
  /** Close a child tab. Closing never touches the session itself. */
  close(sessionID: string): void
  /** Prune vanished sessions and return the next active id, if it moved. */
  recover(sessions: SessionSummary[], activeSessionID: string | null): string | null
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
 * Open conversation tabs per workspace, ephemeral for this app run. The active
 * tab is `activeSessionID` in the app store, so the two cannot disagree; this
 * store holds which sessions are open, their order, and the one pending
 * Back-to-parent reveal the chat pane is working through.
 */
export const useSessionTabsStore = create<SessionTabsState>()((set, get) => ({
  groups: {},
  /** The pending reveal, if any; see `requestAnchor`. */
  anchor: null,
  anchorOutcome: null,

  open(sessionID, sessions) {
    const groups = openSessionTab(get().groups, sessions, sessionID)
    if (groups !== get().groups) set({ groups })
  },

  close(sessionID) {
    const groups = closeSessionTab(get().groups, sessionID)
    if (groups !== get().groups) set({ groups })
  },

  recover(sessions, activeSessionID) {
    const result = recoverTabs(get().groups, sessions, activeSessionID)
    if (result.groups !== get().groups) set({ groups: result.groups })
    return result.active
  },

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

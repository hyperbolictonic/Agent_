import type { SessionSummary } from '../../../shared/types'

/** A session's ancestors, root first, stopping at an unknown parent or a repeat. */
export function sessionAncestorIDs(sessions: SessionSummary[], sessionID: string): string[] {
  const byID = new Map(sessions.map((session) => [session.id, session]))
  const chain: string[] = []
  const seen = new Set<string>([sessionID])
  let parentID = byID.get(sessionID)?.parentID
  while (parentID) {
    const parent = byID.get(parentID)
    if (!parent || seen.has(parent.id)) break
    seen.add(parent.id)
    chain.unshift(parent.id)
    parentID = parent.parentID
  }
  return chain
}

/** True when following raw parent links from `session` reaches `rootID`. */
function descendsFrom(
  byID: Map<string, SessionSummary>,
  session: SessionSummary,
  rootID: string
): boolean {
  const seen = new Set<string>([session.id])
  let parentID = session.parentID
  while (parentID) {
    if (parentID === rootID) return true
    if (seen.has(parentID)) return false
    seen.add(parentID)
    parentID = byID.get(parentID)?.parentID
  }
  return false
}

/**
 * Every session below `rootID`, in the list's own order, root excluded. Depth is
 * not flattened away: a grandchild is included, so a child that delegates does
 * not hide its own thread. A parent missing from the list ends that chain, so a
 * session orphaned by a deletion never appears here.
 */
export function sessionDescendantIDs(sessions: SessionSummary[], rootID: string): string[] {
  const byID = new Map(sessions.map((session) => [session.id, session]))
  return sessions
    .filter((session) => session.id !== rootID && descendsFrom(byID, session, rootID))
    .map((session) => session.id)
}

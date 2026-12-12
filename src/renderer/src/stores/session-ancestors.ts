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

/** The expansion map with each given session expanded, unchanged when it already is. */
export function expandSessions(
  expanded: Record<string, boolean>,
  sessionIDs: string[]
): Record<string, boolean> {
  const pending = sessionIDs.filter((sessionID) => expanded[sessionID] !== true)
  if (pending.length === 0) return expanded
  const next = { ...expanded }
  for (const sessionID of pending) next[sessionID] = true
  return next
}

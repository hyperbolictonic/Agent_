import type { SessionSummary } from '../../../../shared/types'

/** Encode an app agent as a session filter value. */
export function botFilter(botID: string): string {
  return `bot:${botID}`
}

/** Encode an OpenCode agent as a session filter value. */
export function openCodeFilter(agentID: string): string {
  return `oc:${agentID}`
}

/** Filter sessions by a case-insensitive title query and an encoded agent filter. */
export function filterSessions(
  sessions: SessionSummary[],
  query: string,
  agentFilter: string | null
): SessionSummary[] {
  const term = query.trim().toLowerCase()
  const [kind, id] = agentFilter?.split(':', 2) ?? []

  return sessions.filter((session) => {
    if (kind === 'bot' && session.botID !== id) return false
    if (kind === 'oc' && session.agent !== id) return false
    return term === '' || session.title.toLowerCase().includes(term)
  })
}

/** Put sessions with active work or the current selection first, then newest. */
export function sortSessions(
  sessions: SessionSummary[],
  isActive: (session: SessionSummary) => boolean
): SessionSummary[] {
  return [...sessions].sort((left, right) => {
    const leftActive = isActive(left)
    const rightActive = isActive(right)
    if (leftActive !== rightActive) return leftActive ? -1 : 1
    return right.updatedAt - left.updatedAt
  })
}

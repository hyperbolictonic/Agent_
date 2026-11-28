import type { SessionSummary } from '../../../../shared/types'

/** Filter sessions by a case-insensitive title query and an optional agent. */
export function filterSessions(
  sessions: SessionSummary[],
  query: string,
  botID: string | null
): SessionSummary[] {
  const term = query.trim().toLowerCase()
  return sessions.filter((session) => {
    if (botID && session.botID !== botID) return false
    return term === '' || session.title.toLowerCase().includes(term)
  })
}

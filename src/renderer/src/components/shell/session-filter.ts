import type { SessionSummary } from '../../../../shared/types'
import type { SessionSort } from '@/stores/app-state'

/** Value of the project filter that keeps sessions without a project. */
export const NO_PROJECT = 'none'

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

/** Keep sessions in one project, or only sessions without one. */
export function filterByProject(
  sessions: SessionSummary[],
  projectFilter: string | null,
  projectOf: (session: SessionSummary) => string | null
): SessionSummary[] {
  if (!projectFilter) return sessions
  return sessions.filter((session) =>
    projectFilter === NO_PROJECT ? !projectOf(session) : projectOf(session) === projectFilter
  )
}

/** Put sessions with active work or the current selection first, then newest. */
export function sortSessions(
  sessions: SessionSummary[],
  isActive: (session: SessionSummary) => boolean,
  sort: SessionSort = 'recent',
  projectNameOf: (session: SessionSummary) => string = () => ''
): SessionSummary[] {
  return [...sessions].sort((left, right) => {
    if (sort === 'project') {
      const byProject = projectNameOf(left).localeCompare(projectNameOf(right))
      if (byProject !== 0) return byProject
    }
    const leftActive = isActive(left)
    const rightActive = isActive(right)
    if (leftActive !== rightActive) return leftActive ? -1 : 1
    return right.updatedAt - left.updatedAt
  })
}

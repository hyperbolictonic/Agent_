import type { SessionSummary } from '../../../../shared/types'
import type { SessionFacets, SessionSort } from '@/stores/app-state'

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

/** Lookups the session list needs, supplied by the view that owns the stores. */
export interface SessionFilterContext {
  projectOf: (session: SessionSummary) => string | null
  isRunning: (session: SessionSummary) => boolean
  isUnread: (session: SessionSummary) => boolean
  needsAttention: (session: SessionSummary) => boolean
}

/** Filter by a case-insensitive title query. */
export function filterByTitle(sessions: SessionSummary[], query: string): SessionSummary[] {
  const term = query.trim().toLowerCase()
  if (term === '') return sessions
  return sessions.filter((session) => session.title.toLowerCase().includes(term))
}

/** Apply search, agent, project, and status facets to the session list. */
export function filterSessions(
  sessions: SessionSummary[],
  query: string,
  facets: SessionFacets,
  context: SessionFilterContext
): SessionSummary[] {
  return filterByTitle(sessions, query).filter((session) => {
    if (facets.agents.length > 0) {
      const keys = [botFilter(session.botID)]
      if (session.agent) keys.push(openCodeFilter(session.agent))
      if (!keys.some((key) => facets.agents.includes(key))) return false
    }
    if (facets.projects.length > 0) {
      const projectID = context.projectOf(session) ?? NO_PROJECT
      if (!facets.projects.includes(projectID)) return false
    }
    if (facets.status === 'running') return context.isRunning(session)
    if (facets.status === 'unread') return context.isUnread(session)
    if (facets.status === 'attention') {
      return context.needsAttention(session) || context.isUnread(session)
    }
    return true
  })
}

/** Everything the sort needs to order sessions and compare their projects. */
export interface SessionSortInput {
  mode: SessionSort
  isActive: (session: SessionSummary) => boolean
  recentAt: (session: SessionSummary) => number
  projectRecentAt: (session: SessionSummary) => number
  projectActiveOf: (session: SessionSummary) => boolean
}

/** Order by recent activity, project recency, or a literal title sort. */
export function sortSessions(
  sessions: SessionSummary[],
  input: SessionSortInput
): SessionSummary[] {
  return [...sessions].sort((left, right) => {
    if (input.mode === 'alphabetical' || input.mode === 'reverse') {
      const byTitle = left.title.localeCompare(right.title, undefined, { sensitivity: 'base' })
      return input.mode === 'alphabetical' ? byTitle : -byTitle
    }
    if (input.mode === 'project') {
      const leftProjectActive = input.projectActiveOf(left)
      const rightProjectActive = input.projectActiveOf(right)
      if (leftProjectActive !== rightProjectActive) return leftProjectActive ? -1 : 1
      const byProject = input.projectRecentAt(right) - input.projectRecentAt(left)
      if (byProject !== 0) return byProject
    }
    const leftActive = input.isActive(left)
    const rightActive = input.isActive(right)
    if (leftActive !== rightActive) return leftActive ? -1 : 1
    return input.recentAt(right) - input.recentAt(left)
  })
}

import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionFacets, SessionSort } from '@/stores/app-state'
import type { SessionSummary } from '../../../../shared/types'
import type { SessionAttentionApi } from './session-attention'
import { filterSessions, sortSessions } from './session-filter'
import { sessionProjectIndex } from './session-projects'

/** Everything needed to filter and order the flat session list. */
export interface SessionListInput {
  sessions: SessionSummary[]
  chats: Chat[]
  projects: Project[]
  query: string
  facets: SessionFacets
  sort: SessionSort
  attention: SessionAttentionApi
}

/** The ordered rows and whether any facet is narrowing the list. */
export interface SessionListResult {
  visible: SessionSummary[]
  filtering: boolean
}

/** Filter and order the flat session list, including project-level recency. */
export function buildSessionList(input: SessionListInput): SessionListResult {
  const { projectIDOf } = sessionProjectIndex(input.projects, input.chats)
  const { attention } = input

  const projectRecent = new Map<string, number>()
  const projectActive = new Set<string>()
  for (const session of input.sessions) {
    const key = projectIDOf(session) ?? ''
    projectRecent.set(key, Math.max(projectRecent.get(key) ?? 0, attention.recentAt(session)))
    if (attention.isActive(session)) projectActive.add(key)
  }

  const filtered = filterSessions(input.sessions, input.query, input.facets, {
    projectOf: projectIDOf,
    isRunning: attention.isRunning,
    isUnread: attention.isUnread,
    needsAttention: attention.needsAttention
  })
  const visible = sortSessions(filtered, {
    mode: input.sort,
    isActive: attention.isActive,
    recentAt: attention.recentAt,
    projectRecentAt: (session) => {
      const key = projectIDOf(session) ?? ''
      return projectRecent.get(key) ?? attention.recentAt(session)
    },
    projectActiveOf: (session) => projectActive.has(projectIDOf(session) ?? '')
  })

  return {
    visible,
    filtering:
      input.query.trim() !== '' ||
      input.facets.agents.length > 0 ||
      input.facets.projects.length > 0 ||
      input.facets.status !== 'all'
  }
}

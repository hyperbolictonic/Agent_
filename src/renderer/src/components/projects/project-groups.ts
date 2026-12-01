import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'
import { filterByTitle, sortSessions } from '../shell/session-filter'

/** One project folder and the sessions that run inside it. */
export interface ProjectGroupItem {
  project: Project
  sessions: SessionSummary[]
}

/** The projects, sessions, and lookup data needed to build the folder tree. */
export interface ProjectGroupInput {
  projects: Project[]
  sessions: SessionSummary[]
  chats: Chat[]
  query: string
  isActive: (session: SessionSummary) => boolean
  recentAt?: (session: SessionSummary) => number
}

/** Group sessions under their project, filtered by project name or session title. */
export function groupProjectSessions(input: ProjectGroupInput): ProjectGroupItem[] {
  const term = input.query.trim().toLowerCase()
  const chatOf = new Map(input.chats.map((chat) => [chat.sessionID, chat]))
  const known = new Set(input.projects.map((project) => project.id))
  const projectIDOf = (session: SessionSummary): string | undefined => {
    const projectID = chatOf.get(session.id)?.projectID
    return projectID && known.has(projectID) ? projectID : undefined
  }

  const nested = new Map<string, SessionSummary[]>()
  for (const session of input.sessions) {
    const projectID = projectIDOf(session)
    if (!projectID) continue
    nested.set(projectID, [...(nested.get(projectID) ?? []), session])
  }

  const groups: ProjectGroupItem[] = []
  const recentAt = input.recentAt ?? ((session: SessionSummary) => session.updatedAt)
  for (const project of input.projects) {
    const members = nested.get(project.id) ?? []
    const nameMatch = term !== '' && project.name.toLowerCase().includes(term)
    const sessions = sortSessions(filterByTitle(members, nameMatch ? '' : input.query), {
      mode: 'recent',
      isActive: input.isActive,
      recentAt,
      projectRecentAt: () => 0,
      projectActiveOf: () => false
    })
    if (term !== '' && !nameMatch && sessions.length === 0) continue
    groups.push({ project, sessions })
  }

  return groups.sort((left, right) => {
    const leftActive = left.sessions.some(input.isActive)
    const rightActive = right.sessions.some(input.isActive)
    if (leftActive !== rightActive) return leftActive ? -1 : 1
    return latest(right, recentAt) - latest(left, recentAt)
  })
}

function latest(group: ProjectGroupItem, recentAt: (session: SessionSummary) => number): number {
  return group.sessions.reduce(
    (newest, session) => Math.max(newest, recentAt(session)),
    group.project.updatedAt
  )
}

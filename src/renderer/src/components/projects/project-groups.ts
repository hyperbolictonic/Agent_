import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'
import { filterSessions, sortSessions } from '../shell/session-filter'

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
  for (const project of input.projects) {
    const members = nested.get(project.id) ?? []
    const nameMatch = term !== '' && project.name.toLowerCase().includes(term)
    const sessions = sortSessions(
      filterSessions(members, nameMatch ? '' : input.query, null),
      input.isActive
    )
    if (term !== '' && !nameMatch && sessions.length === 0) continue
    groups.push({ project, sessions })
  }

  return groups.sort((left, right) => {
    const leftActive = left.sessions.some(input.isActive)
    const rightActive = right.sessions.some(input.isActive)
    if (leftActive !== rightActive) return leftActive ? -1 : 1
    return latest(right) - latest(left)
  })
}

function latest(group: ProjectGroupItem): number {
  return group.sessions.reduce(
    (newest, session) => Math.max(newest, session.updatedAt),
    group.project.updatedAt
  )
}

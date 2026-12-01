import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'

/** Resolve a session's project ID and name without repeating chat lookups. */
export interface SessionProjectIndex {
  projectIDOf: (session: SessionSummary) => string | null
  projectNameOf: (session: SessionSummary) => string
}

/** Map sessions to their project through the chat record that owns them. */
export function sessionProjectIndex(projects: Project[], chats: Chat[]): SessionProjectIndex {
  const projectByID = new Map(projects.map((project) => [project.id, project]))
  const chatOf = new Map(chats.map((chat) => [chat.sessionID, chat]))

  const projectIDOf = (session: SessionSummary): string | null => {
    const projectID = chatOf.get(session.id)?.projectID
    return projectID && projectByID.has(projectID) ? projectID : null
  }

  return {
    projectIDOf,
    projectNameOf: (session) => {
      const projectID = projectIDOf(session)
      return projectID ? (projectByID.get(projectID)?.name ?? '') : ''
    }
  }
}

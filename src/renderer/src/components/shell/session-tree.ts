import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'
import { filterSessions, sortSessions } from './session-filter'

/** One top-level row in the sessions navigator: a loose session or a project. */
export type SessionTreeItem =
  | { kind: 'session'; session: SessionSummary }
  | { kind: 'project'; project: Project; sessions: SessionSummary[] }

/** Everything the navigator needs to place sessions under their project. */
export interface SessionTreeInput {
  sessions: SessionSummary[]
  chats: Chat[]
  projects: Project[]
  query: string
  agentFilter: string | null
  isActive: (session: SessionSummary) => boolean
}

function isActiveItem(item: SessionTreeItem, isActive: SessionTreeInput['isActive']): boolean {
  if (item.kind === 'session') return isActive(item.session)
  return item.sessions.some(isActive)
}

function itemTime(item: SessionTreeItem): number {
  if (item.kind === 'session') return item.session.updatedAt
  return item.sessions.reduce(
    (latest, session) => Math.max(latest, session.updatedAt),
    item.project.updatedAt
  )
}

/**
 * Build the navigator in one pass: loose sessions first, then expandable project
 * groups. A project name match keeps all of its sessions; otherwise the query
 * filters session titles in both places. Active items float to the top.
 */
export function buildSessionTree(input: SessionTreeInput): SessionTreeItem[] {
  const term = input.query.trim().toLowerCase()
  const projects = new Map(input.projects.map((project) => [project.id, project]))
  const chatOf = new Map(input.chats.map((chat) => [chat.sessionID, chat]))
  const projectOf = (session: SessionSummary): Project | undefined => {
    const projectID = chatOf.get(session.id)?.projectID
    return projectID ? projects.get(projectID) : undefined
  }

  const loose = sortSessions(
    filterSessions(
      input.sessions.filter((session) => !projectOf(session)),
      input.query,
      input.agentFilter
    ),
    input.isActive
  )
  const items: SessionTreeItem[] = loose.map((session) => ({ kind: 'session', session }))

  const nested = new Map<string, SessionSummary[]>()
  for (const session of input.sessions) {
    const project = projectOf(session)
    if (!project) continue
    nested.set(project.id, [...(nested.get(project.id) ?? []), session])
  }

  for (const project of input.projects) {
    const members = nested.get(project.id) ?? []
    const nameMatch = term !== '' && project.name.toLowerCase().includes(term)
    const sessions = sortSessions(
      filterSessions(members, nameMatch ? '' : input.query, input.agentFilter),
      input.isActive
    )
    if ((term !== '' || input.agentFilter !== null) && !nameMatch && sessions.length === 0) continue
    items.push({ kind: 'project', project, sessions })
  }

  return items.sort((left, right) => {
    const leftActive = isActiveItem(left, input.isActive)
    const rightActive = isActiveItem(right, input.isActive)
    if (leftActive !== rightActive) return leftActive ? -1 : 1
    return itemTime(right) - itemTime(left)
  })
}

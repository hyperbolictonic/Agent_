import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'
import { parseCommand, isComposerCommand, type ComposerCommand } from './commands'

/** One session a message can be addressed to with `#handle`. */
export interface SessionCandidate {
  /** Stable key for React and the menu. */
  key: string
  id: string
  title: string
  /** What `#` completes to; unique across the list. */
  handle: string
  /** Project name, when the session runs in one. */
  project?: string
}

/** Lowercase words joined by single hyphens, the same shape as chat handles. */
export function sessionHandle(title: string, taken: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'session'
  let handle = base
  let suffix = 2
  while (taken.has(handle)) handle = `${base}-${suffix++}`
  taken.add(handle)
  return handle
}

/** Split a leading `#handle` into its session and the message body. */
export function addressedMessage(
  value: string,
  sessions: SessionCandidate[]
): { session: SessionCandidate; text: string } | null {
  const match = /^#(\S+)\s+([\s\S]+)$/.exec(value.trim())
  if (!match) return null
  const session = sessions.find((item) => item.handle === match[1])
  return session ? { session, text: match[2] } : null
}

/** Where a composer submission goes: another session, a local command, or this one. */
export type Submission =
  | { kind: 'session'; sessionID: string; text: string }
  | { kind: 'command'; name: ComposerCommand; args: string }
  | { kind: 'message'; text: string }

/**
 * Resolve one composer submission. `#handle message` and
 * `/tell handle message` address another session, `/stop`, `/new`, `/rename`
 * and `/review` run locally, and everything else - including an address that
 * does not resolve - is an ordinary message.
 */
export function resolveSubmission(value: string, sessions: SessionCandidate[]): Submission {
  const command = parseCommand(value)
  if (command?.name === 'tell') {
    const addressed = addressedMessage(`#${command.args.replace(/^#/, '')}`, sessions)
    if (addressed) {
      return { kind: 'session', sessionID: addressed.session.id, text: addressed.text }
    }
  }
  if (command && isComposerCommand(command.name)) {
    return { kind: 'command', name: command.name, args: command.args }
  }
  const addressed = addressedMessage(value, sessions)
  if (addressed) {
    return { kind: 'session', sessionID: addressed.session.id, text: addressed.text }
  }
  return { kind: 'message', text: value }
}

/**
 * Sessions a composer can address, current project first and then by recency.
 *
 * Project membership lives on the chat, not the session, so a session without
 * a chat is listed without a project. The active session is excluded: a
 * message to yourself is just a message.
 */
export function sessionCandidates(input: {
  sessions: SessionSummary[]
  projects: Project[]
  chats: Chat[]
  excludeID?: string
  currentProjectID?: string
}): SessionCandidate[] {
  const projectName = new Map(input.projects.map((project) => [project.id, project.name]))
  const projectOf = new Map(input.chats.map((chat) => [chat.sessionID, chat.projectID] as const))
  const taken = new Set<string>()
  const ordered = [...input.sessions]
    .filter((session) => session.id !== input.excludeID)
    .sort((left, right) => right.updatedAt - left.updatedAt)

  const rows = ordered.map((session) => {
    const projectID = projectOf.get(session.id)
    return {
      session,
      projectID,
      project: projectID ? projectName.get(projectID) : undefined
    }
  })

  rows.sort((left, right) => {
    const leftCurrent = left.projectID === input.currentProjectID ? 1 : 0
    const rightCurrent = right.projectID === input.currentProjectID ? 1 : 0
    return rightCurrent - leftCurrent
  })

  return rows.map(({ session, project }) => ({
    key: `session:${session.id}`,
    id: session.id,
    title: session.title,
    handle: sessionHandle(session.title, taken),
    project
  }))
}

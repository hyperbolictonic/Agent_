import type { Chat } from '../../shared/chat-types'
import type { Project } from '../../shared/project-types'
import type { MoveSessionToProjectInput } from '../../shared/project-contracts'
import type { OpenCodePort } from '../opencode/port'
import type { ChatRegistry } from './registry'

/** What adopting a session needs; passed in so this stays a plain function. */
export interface AdoptDeps {
  chats: Pick<ChatRegistry, 'list' | 'linkToProject'>
  port: Pick<OpenCodePort, 'moveSession'>
}

/**
 * When to use: move a session into a project that has no agent of its own. The
 * session already has one — it was started from a bot and has been chatting with
 * it — so the project adopts that agent instead of refusing the move. Demanding a
 * roster first would make the user configure a project in order to keep a
 * conversation that already works.
 */
export async function adoptIntoEmptyProject(
  deps: AdoptDeps,
  input: MoveSessionToProjectInput,
  project: Project
): Promise<Chat> {
  const existing = (await deps.chats.list()).find((chat) => chat.sessionID === input.sessionID)
  if (!existing) {
    throw new Error(
      'This session has no app agent to keep. Add an agent to the project, then move it again.'
    )
  }
  await deps.port.moveSession(input.sessionID, project.folder)
  return deps.chats.linkToProject({
    sessionID: input.sessionID,
    name: input.title?.trim() || existing.name || project.name,
    botID: existing.botID,
    workspace: project.folder,
    projectID: project.id,
    participants: existing.participants
  })
}

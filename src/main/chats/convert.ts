import type { ConvertSessionInput } from '../../shared/chat-contracts'
import type { Chat } from '../../shared/chat-types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import type { RoleRegistry } from '../roles/registry'
import type { SettingsService } from '../settings'
import { resolveParticipants } from './participants'
import type { ChatRegistry } from './registry'

/** What a session conversion needs: the same pieces the chat runner holds. */
export interface ConvertDeps {
  bots: BotRegistry
  chats: ChatRegistry
  roles: RoleRegistry
  settings: SettingsService
  port: OpenCodePort
  chatParent?: (override?: string) => Promise<string>
}

/**
 * Give a one-agent session a roster: create its own workspace, move the live
 * session there, and record the roster. The conversation carries over.
 */
export async function convertSession(deps: ConvertDeps, input: ConvertSessionInput): Promise<Chat> {
  const existing = (await deps.chats.list()).find((chat) => chat.sessionID === input.sessionID)
  if (existing) return existing
  const bots = await deps.bots.list()
  const host = bots.find((bot) => bot.id === input.botID)
  if (!host) throw new Error('Agent not found')
  const settings = await deps.settings.read()
  const resolved = await resolveParticipants(
    [{ kind: 'agent', id: host.id, name: host.name }, input.participant],
    settings,
    bots,
    deps.roles
  )
  const parent = deps.chatParent ? await deps.chatParent(undefined) : undefined
  const chat = await deps.chats.create(
    input.title?.trim() || host.name,
    host.id,
    resolved,
    undefined,
    undefined,
    parent
  )
  try {
    await deps.port.moveSession(input.sessionID, chat.workspace)
  } catch (error) {
    await deps.chats.remove(chat.id)
    throw error
  }
  return deps.chats.attachSession(chat.id, input.sessionID)
}

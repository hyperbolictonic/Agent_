import { stat } from 'node:fs/promises'
import type { BotRegistry } from '../bots/registry'
import type { ChatRegistry } from '../chats/registry'
import type { TerminalTarget } from '../../shared/terminal'

/** What a terminal needs to find its workspace. */
export interface TerminalServices {
  registry: BotRegistry
  chats: ChatRegistry
  /** Announce background output so the strip can mark a tab unread. */
  notifyActivity?: (id: string) => void
}

/** The folder a workspace's shells run in. */
export async function workspaceFor(
  services: TerminalServices,
  target: TerminalTarget
): Promise<string> {
  if ('chatID' in target) {
    const chat = (await services.chats.list()).find((item) => item.id === target.chatID)
    if (!chat) throw new Error('Chat not found')
    await assertFolder(chat.workspace)
    return chat.workspace
  }
  const bot = (await services.registry.list()).find((item) => item.id === target.botID)
  if (!bot) throw new Error('Agent not found')
  await assertFolder(bot.workspace)
  return bot.workspace
}

async function assertFolder(folder: string): Promise<void> {
  const info = await stat(folder).catch(() => null)
  if (!info?.isDirectory()) throw new Error('The workspace folder no longer exists')
}

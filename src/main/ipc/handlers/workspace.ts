import { ipcMain } from 'electron'
import { workspaceListSchema } from '../../../shared/contracts'
import type { Services } from '../../composition'
import { requireBot } from '../require-bot'

/** Register read-only workspace listing handlers. */
export function registerWorkspaceHandlers(services: Services): void {
  ipcMain.handle('workspace:list', async (_event, input: unknown) => {
    const parsed = workspaceListSchema.parse(input)
    if (parsed.chatID) {
      const chat = (await services.chats.list()).find((item) => item.id === parsed.chatID)
      if (!chat) throw new Error('Chat not found')
      return services.workspaceForChat(chat).files.list(parsed.path ?? '')
    }
    if (!parsed.botID) throw new Error('Provide botID or chatID')
    const bot = await requireBot(services, parsed.botID)
    return services.workspaceFor(bot).files.list(parsed.path ?? '')
  })
}

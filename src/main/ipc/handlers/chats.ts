import { ipcMain } from 'electron'
import { chatIDSchema, createChatSchema } from '../../../shared/chat-contracts'
import type { Services } from '../../composition'

/** Register chat handlers. */
export function registerChatHandlers(services: Services): void {
  ipcMain.handle('chat:list', () => services.chats.list())
  ipcMain.handle('chat:create', async (_event, input: unknown) => {
    const parsed = createChatSchema.parse(input)
    return services.chatRunner.create(parsed)
  })
  ipcMain.handle('chat:remove', async (_event, input: unknown) => {
    const { id } = chatIDSchema.parse(input)
    return services.chats.remove(id)
  })
}

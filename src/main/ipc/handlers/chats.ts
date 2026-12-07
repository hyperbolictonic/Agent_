import { ipcMain } from 'electron'
import {
  chatIDSchema,
  convertSessionSchema,
  createChatSchema,
  updateChatParticipantsSchema
} from '../../../shared/chat-contracts'
import type { Services } from '../../composition'
import { convertSession } from '../../chats/convert'

/** Register chat handlers. */
export function registerChatHandlers(services: Services): void {
  ipcMain.handle('chat:list', () => services.chats.list())
  ipcMain.handle('chat:create', async (_event, input: unknown) => {
    const parsed = createChatSchema.parse(input)
    const created = await services.chatRunner.create(parsed)
    try {
      await services.mcpConfig.applyTo(created.chat.workspace)
    } catch (error) {
      console.error('[mcp] materialize failed', error)
    }
    return created
  })
  ipcMain.handle('chat:convert', async (_event, input: unknown) => {
    const parsed = convertSessionSchema.parse(input)
    return convertSession(
      {
        bots: services.registry,
        chats: services.chats,
        roles: services.roles,
        settings: services.settings,
        port: services.port,
        chatParent: (parent) => services.locations.chatParent(parent)
      },
      parsed
    )
  })
  ipcMain.handle('chat:updateParticipants', async (_event, input: unknown) => {
    const parsed = updateChatParticipantsSchema.parse(input)
    return services.chatRunner.updateParticipants(parsed)
  })
  ipcMain.handle('chat:remove', async (_event, input: unknown) => {
    const { id } = chatIDSchema.parse(input)
    return services.chats.remove(id)
  })
}

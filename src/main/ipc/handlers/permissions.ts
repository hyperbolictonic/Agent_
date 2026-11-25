import { ipcMain } from 'electron'
import { botIDSchema, permissionReplySchema } from '../../../shared/contracts'
import type { Services } from '../../composition'
import { requireBot } from '../require-bot'

/** Register permission listing and approval handlers. */
export function registerPermissionHandlers(services: Services): void {
  ipcMain.handle('permission:list', async (_event, input: unknown) => {
    const { botID } = botIDSchema.parse(input)
    const bot = await requireBot(services, botID)
    return services.port.pendingPermissions(bot.workspace)
  })

  ipcMain.handle('permission:reply', async (_event, input: unknown) => {
    const parsed = permissionReplySchema.parse(input)
    await services.port.replyPermission(parsed.sessionID, parsed.requestID, parsed.decision)
  })
}

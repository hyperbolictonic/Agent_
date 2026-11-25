import { ipcMain } from 'electron'
import { permissionReplySchema } from '../../../shared/contracts'
import type { Services } from '../../composition'

/** Register permission approval handlers. */
export function registerPermissionHandlers(services: Services): void {
  ipcMain.handle('permission:reply', async (_event, input: unknown) => {
    const parsed = permissionReplySchema.parse(input)
    await services.port.replyPermission(parsed.sessionID, parsed.requestID, parsed.decision)
  })
}

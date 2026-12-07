import { ipcMain } from 'electron'
import { removeCredentialSchema, saveCredentialSchema } from '../../../shared/oauth'
import type { Services } from '../../composition'

/** Re-apply the service env; a restart failure must not fail the save. */
async function restart(services: Services): Promise<void> {
  try {
    await services.port.restartService()
  } catch (error) {
    console.error('[opencode] could not restart for MCP credentials', error)
  }
}

/** Register OAuth credential reads, saves and removals. */
export function registerCredentialHandlers(services: Services): void {
  ipcMain.handle('credentials:list', () => services.credentials.list())
  ipcMain.handle('credentials:save', async (_event, input: unknown) => {
    const profile = await services.credentials.save(saveCredentialSchema.parse(input))
    await restart(services)
    return profile
  })
  ipcMain.handle('credentials:remove', async (_event, input: unknown) => {
    await services.credentials.remove(removeCredentialSchema.parse(input).id)
    await restart(services)
  })
}

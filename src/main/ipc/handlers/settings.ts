import { ipcMain } from 'electron'
import { setModuleSchema } from '../../../shared/settings'
import type { Services } from '../../composition'

/** Register settings reads and module toggle handlers. */
export function registerSettingsHandlers(services: Services): void {
  ipcMain.handle('settings:get', () => services.settings.read())
  ipcMain.handle('settings:setModule', async (_event, input: unknown) => {
    const parsed = setModuleSchema.parse(input)
    return services.settings.setModule(parsed.id, parsed.enabled)
  })
}

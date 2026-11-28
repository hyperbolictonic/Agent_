import { ipcMain } from 'electron'
import {
  setAvatarPackSchema,
  setDefaultAvatarBackgroundSchema,
  setDefaultAvatarPackSchema,
  setModuleSchema,
  setOpenCodeAgentsSchema
} from '../../../shared/settings'
import type { Services } from '../../composition'

/** Register settings reads, module toggles, visibility, and avatar defaults. */
export function registerSettingsHandlers(services: Services): void {
  ipcMain.handle('settings:get', () => services.settings.read())
  ipcMain.handle('settings:setModule', async (_event, input: unknown) => {
    const parsed = setModuleSchema.parse(input)
    return services.settings.setModule(parsed.id, parsed.enabled)
  })
  ipcMain.handle('settings:setOpenCodeAgents', async (_event, input: unknown) => {
    const parsed = setOpenCodeAgentsSchema.parse(input)
    return services.settings.setShowOpenCodeAgents(parsed.enabled)
  })
  ipcMain.handle('settings:setAvatarPack', async (_event, input: unknown) => {
    const parsed = setAvatarPackSchema.parse(input)
    return services.settings.setAvatarPackEnabled(parsed.id, parsed.enabled)
  })
  ipcMain.handle('settings:setDefaultAvatarPack', async (_event, input: unknown) => {
    const parsed = setDefaultAvatarPackSchema.parse(input)
    return services.settings.setDefaultAvatarPack(parsed.id)
  })
  ipcMain.handle('settings:setDefaultAvatarBackground', async (_event, input: unknown) => {
    const parsed = setDefaultAvatarBackgroundSchema.parse(input)
    return services.settings.setDefaultAvatarBackground(parsed.color)
  })
}

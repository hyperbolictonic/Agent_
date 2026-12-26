import { ipcMain } from 'electron'
import { isAbsolute } from 'node:path'
import { requirePreset } from '../../../shared/mcp-presets'
import {
  addMcpServerSchema,
  applyMcpPresetSchema,
  setMcpClientIdSchema,
  setMcpDiscoveredSchema,
  setMcpPresetEnabledSchema,
  setMcpServerEnabledSchema
} from '../../../shared/mcp-settings'
import {
  setReplyHighlightSchema,
  setReplyTextSizeSchema
} from '../../../shared/reply-text-settings'
import {
  setAgentDefaultsSchema,
  setAvatarPackSchema,
  setDefaultAvatarBackgroundSchema,
  setDefaultAvatarPackSchema,
  setEnabledSchema,
  setImagesRootSchema,
  setModuleSchema,
  setTerminalPaletteSchema,
  setWorkspaceRootSchema
} from '../../../shared/settings'
import type { Services } from '../../composition'

/** Register the preferences that change how the app looks. */
function registerAppearanceHandlers(services: Services): void {
  ipcMain.handle('settings:setTerminalPalette', async (_event, input: unknown) => {
    const parsed = setTerminalPaletteSchema.parse(input)
    return services.settings.setPreference({ terminalPalette: parsed.palette })
  })
  ipcMain.handle('settings:setReplyTextSize', async (_event, input: unknown) => {
    const parsed = setReplyTextSizeSchema.parse(input)
    return services.settings.setPreference(
      parsed.target === 'thinking'
        ? { thinkingTextSize: parsed.size }
        : { toolTextSize: parsed.size }
    )
  })
  ipcMain.handle('settings:setReplyHighlight', async (_event, input: unknown) => {
    const parsed = setReplyHighlightSchema.parse(input)
    return services.settings.setPreference({ replyHighlight: parsed.highlight })
  })
}

/**
 * Register settings reads, module toggles, visibility, avatars, models,
 * workspace folders, and app-owned MCP servers.
 */
export function registerSettingsHandlers(services: Services): void {
  ipcMain.handle('settings:get', () => services.settings.read())
  ipcMain.handle('settings:setWorkspaceRoot', async (_event, input: unknown) => {
    const parsed = setWorkspaceRootSchema.parse(input)
    if (parsed.root && !isAbsolute(parsed.root)) {
      throw new Error('Workspace folder must be an absolute path')
    }
    return services.settings.setWorkspaceRoot(parsed.root)
  })
  ipcMain.handle('settings:setImagesRoot', async (_event, input: unknown) => {
    // The service rejects a relative path; the schema only shapes the input.
    const parsed = setImagesRootSchema.parse(input)
    return services.settings.setImagesRoot(parsed.root)
  })
  ipcMain.handle('settings:setModule', async (_event, input: unknown) => {
    const parsed = setModuleSchema.parse(input)
    return services.settings.setModule(parsed.id, parsed.enabled)
  })
  ipcMain.handle('settings:setOpenCodeAgents', async (_event, input: unknown) => {
    const parsed = setEnabledSchema.parse(input)
    return services.settings.setPreference({ showOpenCodeAgents: parsed.enabled })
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
  ipcMain.handle('settings:setAgentDefaults', async (_event, input: unknown) => {
    const parsed = setAgentDefaultsSchema.parse(input)
    return services.settings.setAgentDefaults(parsed)
  })
  registerAppearanceHandlers(services)
  ipcMain.handle('settings:setKeepRunningInTray', async (_event, input: unknown) => {
    const parsed = setEnabledSchema.parse(input)
    return services.settings.setPreference({ keepRunningInTray: parsed.enabled })
  })
  ipcMain.handle('settings:setToolboxShortcut', async (_event, input: unknown) => {
    const parsed = setEnabledSchema.parse(input)
    return services.settings.setPreference({ toolboxShortcut: parsed.enabled })
  })
  ipcMain.handle('settings:setMcpEnabled', async (_event, input: unknown) => {
    const parsed = setMcpServerEnabledSchema.parse(input)
    return services.mcp.setEnabled(parsed.name, parsed.enabled)
  })
  ipcMain.handle('settings:setMcpDiscovered', async (_event, input: unknown) => {
    const parsed = setMcpDiscoveredSchema.parse(input)
    return services.mcp.setDiscoveredEnabled(parsed.name, parsed.enabled)
  })
  ipcMain.handle('settings:addMcpServer', async (_event, input: unknown) => {
    const parsed = addMcpServerSchema.parse(input)
    return services.mcp.add(parsed)
  })
  ipcMain.handle('settings:applyMcpPreset', async (_event, input: unknown) => {
    const parsed = applyMcpPresetSchema.parse(input)
    return services.mcp.applyPreset(requirePreset(parsed.id), parsed.selection)
  })
  ipcMain.handle('settings:setMcpPresetEnabled', async (_event, input: unknown) => {
    const parsed = setMcpPresetEnabledSchema.parse(input)
    return services.mcp.setPresetEnabled(requirePreset(parsed.id), parsed.enabled)
  })
  ipcMain.handle('settings:setMcpClientId', async (_event, input: unknown) => {
    const parsed = setMcpClientIdSchema.parse(input)
    return services.mcp.setClientId(requirePreset(parsed.id), parsed.clientId)
  })
}

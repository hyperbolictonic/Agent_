import { ipcMain } from 'electron'
import { mcpEnvStatusSchema } from '../../../shared/mcp-settings'
import { workspaceListSchema } from '../../../shared/workspace-contracts'
import type { Services } from '../../composition'
import { envRequirements, presetEnvRequirements } from '../../mcp/oauth'
import { requireBot } from '../require-bot'

/** The workspace whose MCP servers the tools column lists. */
async function directoryFor(
  services: Services,
  input: { botID?: string; chatID?: string }
): Promise<string> {
  if (input.chatID) {
    const chat = (await services.chats.list()).find((item) => item.id === input.chatID)
    if (!chat) throw new Error('Chat not found')
    return chat.workspace
  }
  if (!input.botID) throw new Error('Provide botID or chatID')
  const bot = await requireBot(services, input.botID)
  return bot.workspace
}

/** Register the read-only MCP server listing behind the MCP tool panel. */
export function registerMcpHandlers(services: Services): void {
  ipcMain.handle('mcp:list', async (_event, input: unknown) => {
    const parsed = workspaceListSchema.parse(input)
    return services.port.mcpServers(await directoryFor(services, parsed))
  })
  ipcMain.handle('mcp:discover', () => services.mcpDiscovery.list())
  ipcMain.handle('mcp:envStatus', async (_event, input: unknown) => {
    const { presetID } = mcpEnvStatusSchema.parse(input ?? {})
    const profiles = await services.credentials.list()
    const stored = new Set(
      profiles.filter((profile) => profile.hasSecret).map((profile) => profile.id)
    )
    if (presetID) return presetEnvRequirements(presetID, stored)
    const { mcpServers } = await services.settings.read()
    return envRequirements(mcpServers, stored)
  })
}

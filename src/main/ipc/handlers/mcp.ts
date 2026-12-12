import { ipcMain, shell } from 'electron'
import {
  mcpAuthCancelSchema,
  mcpAuthCompleteSchema,
  mcpAuthStartSchema,
  mcpAuthStatusSchema,
  mcpBrokerAuthorizeSchema,
  mcpEnvStatusSchema
} from '../../../shared/mcp-settings'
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

/**
 * Open the provider's sign-in page. Only web URLs are handed to the OS browser;
 * a page that fails to open leaves the returned attempt usable for "Open again".
 */
async function openSignInPage(url: string): Promise<void> {
  let target: URL
  try {
    target = new URL(url)
  } catch {
    throw new Error(`The provider returned an invalid sign-in URL: ${url}`)
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    throw new Error(`The sign-in URL uses ${target.protocol}, which cannot be opened here.`)
  }
  try {
    await shell.openExternal(url)
  } catch (error) {
    console.error('[mcp] could not open the sign-in page', error)
  }
}

/** Register the read-only MCP server listing behind the MCP tool panel. */
export function registerMcpHandlers(services: Services): void {
  ipcMain.handle('mcp:list', async (_event, input: unknown) => {
    const parsed = workspaceListSchema.parse(input)
    return services.port.mcpServers(await directoryFor(services, parsed))
  })
  ipcMain.handle('mcp:discover', () => services.mcpDiscovery.list())
  ipcMain.handle('mcp:brokerAuthorize', async (_event, input: unknown) => {
    const { name } = mcpBrokerAuthorizeSchema.parse(input)
    await services.broker.authorize(name)
  })
  ipcMain.handle('mcp:brokerStatus', async (_event, input: unknown) => {
    const { name } = mcpBrokerAuthorizeSchema.parse(input)
    return services.broker.status(name)
  })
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
  ipcMain.handle('mcp:authStart', async (_event, input: unknown) => {
    const { server, ...workspace } = mcpAuthStartSchema.parse(input)
    const attempt = await services.port.startMcpAuth(
      await directoryFor(services, workspace),
      server
    )
    // The CLI usually opens the browser itself; a URL it printed is a fallback.
    if (attempt.url) await openSignInPage(attempt.url)
    return attempt
  })
  ipcMain.handle('mcp:authStatus', async (_event, input: unknown) => {
    const { integrationID, attemptID, ...workspace } = mcpAuthStatusSchema.parse(input)
    return services.port.mcpAuthStatus(await directoryFor(services, workspace), {
      integrationID,
      attemptID
    })
  })
  ipcMain.handle('mcp:authComplete', async (_event, input: unknown) => {
    const { integrationID, attemptID, code, ...workspace } = mcpAuthCompleteSchema.parse(input)
    await services.port.completeMcpAuth(
      await directoryFor(services, workspace),
      { integrationID, attemptID },
      code
    )
  })
  ipcMain.handle('mcp:authCancel', async (_event, input: unknown) => {
    const { integrationID, attemptID, ...workspace } = mcpAuthCancelSchema.parse(input)
    await services.port.cancelMcpAuth(await directoryFor(services, workspace), {
      integrationID,
      attemptID
    })
  })
}

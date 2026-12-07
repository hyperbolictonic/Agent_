import { app, ipcMain, shell } from 'electron'
import { createBotSchema, updateBotSchema } from '../../../shared/contracts'
import { openExternalSchema } from '../../../shared/links'
import { resolveInstructions } from '../../../shared/agent-config'
import type { Bot, Bootstrap } from '../../../shared/types'
import type { Services } from '../../composition'
import { writeAgentsDocument } from '../../bots/workspace'

async function bootstrap(services: Services): Promise<Bootstrap> {
  const version = app.getVersion()
  const bots = await services.registry.ensureDefault()
  const status = services.supervisor.status()
  if (status.status !== 'connected') {
    return { status, version, bots, models: [], agents: [] }
  }
  const bot = bots[0]
  const [models, agents] = await Promise.allSettled([
    services.port.models(bot.workspace),
    services.port.agents(bot.workspace)
  ])
  return {
    status,
    version,
    bots,
    models: models.status === 'fulfilled' ? models.value : [],
    agents: agents.status === 'fulfilled' ? agents.value : []
  }
}

/** Register bootstrap and bot-creation handlers. */
export function registerAppHandlers(services: Services): void {
  ipcMain.handle('app:bootstrap', () => bootstrap(services))
  ipcMain.handle('app:openExternal', async (_event, input: unknown) => {
    const parsed = openExternalSchema.parse(input)
    await shell.openExternal(parsed.url)
  })
  ipcMain.handle('bot:create', async (_event, input: unknown) => {
    const { name, instructions } = createBotSchema.parse(input)
    const bot = await services.registry.create(name, instructions)
    try {
      await services.mcpConfig.applyTo(bot.workspace)
    } catch (error) {
      console.error('[mcp] materialize failed', error)
    }
    return bot
  })
  ipcMain.handle('bot:update', async (_event, input: unknown) => {
    const { botID, ...patch } = updateBotSchema.parse(input)
    const bot = await services.registry.update(botID, patch)
    if (patch.profile) {
      await refreshAgentDocument(services, bot)
    }
    return bot
  })
}

/** Keep the agent's own AGENTS.md in step with its role and skills. */
async function refreshAgentDocument(services: Services, bot: Bot): Promise<void> {
  const role = await services.roles.get(bot.profile.roleID)
  const skillIDs = [...new Set([...bot.profile.skillIDs, ...(role?.skillIDs ?? [])])]
  await writeAgentsDocument(bot, resolveInstructions(role, skillIDs, bot.profile))
}

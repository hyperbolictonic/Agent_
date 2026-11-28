import { app, ipcMain } from 'electron'
import { createBotSchema, updateBotSchema } from '../../../shared/contracts'
import type { Bootstrap } from '../../../shared/types'
import type { Services } from '../../composition'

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
  ipcMain.handle('bot:create', async (_event, input: unknown) => {
    const { name, instructions } = createBotSchema.parse(input)
    return services.registry.create(name, instructions)
  })
  ipcMain.handle('bot:update', async (_event, input: unknown) => {
    const { botID, ...patch } = updateBotSchema.parse(input)
    return services.registry.update(botID, patch)
  })
}

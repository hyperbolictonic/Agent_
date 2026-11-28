import { ipcMain } from 'electron'
import {
  createSessionSchema,
  promptSchema,
  renameSessionSchema,
  sessionIDSchema,
  setAgentSchema,
  setModelSchema
} from '../../../shared/contracts'
import type { Services } from '../../composition'
import { requireBot } from '../require-bot'

/** Register session lifecycle and prompt handlers. */
export function registerSessionHandlers(services: Services): void {
  ipcMain.handle('session:list', async () => {
    const bots = await services.registry.list()
    const results = await Promise.allSettled(
      bots.map((bot) => services.port.sessions(bot.workspace, bot.id))
    )
    if (bots.length > 0 && results.every((result) => result.status === 'rejected')) {
      throw results[0].reason
    }
    return results
      .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  })

  ipcMain.handle('session:create', async (_event, input: unknown) => {
    const parsed = createSessionSchema.parse(input)
    const bot = await requireBot(services, parsed.botID)
    return services.port.createSession({
      botID: bot.id,
      directory: bot.workspace,
      title: parsed.title,
      agent: parsed.agent,
      model: bot.model
    })
  })

  ipcMain.handle('session:messages', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    return services.port.messages(sessionID)
  })

  ipcMain.handle('session:prompt', async (_event, input: unknown) => {
    const parsed = promptSchema.parse(input)
    await services.port.prompt(parsed.sessionID, parsed.text)
  })

  ipcMain.handle('session:interrupt', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    await services.port.interrupt(sessionID)
  })

  ipcMain.handle('session:setModel', async (_event, input: unknown) => {
    const parsed = setModelSchema.parse(input)
    await services.port.setModel(parsed.sessionID, parsed.model)
  })

  ipcMain.handle('session:setAgent', async (_event, input: unknown) => {
    const parsed = setAgentSchema.parse(input)
    await services.port.setAgent(parsed.sessionID, parsed.agent)
  })

  ipcMain.handle('session:rename', async (_event, input: unknown) => {
    const parsed = renameSessionSchema.parse(input)
    await services.port.renameSession(parsed.sessionID, parsed.title)
  })

  ipcMain.handle('session:remove', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    await services.port.removeSession(sessionID)
  })
}

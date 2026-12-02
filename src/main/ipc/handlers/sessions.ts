import { ipcMain } from 'electron'
import { z } from 'zod'
import {
  createSessionSchema,
  promptSchema,
  renameSessionSchema,
  sessionIDSchema,
  setAgentSchema,
  setModelSchema
} from '../../../shared/contracts'
import { moveSessionToProjectSchema } from '../../../shared/project-contracts'
import { resolveModel } from '../../../shared/agent-config'
import type { SessionSummary } from '../../../shared/types'
import type { Services } from '../../composition'
import { requireBot } from '../require-bot'

/** List every workspace, keeping project folders from duplicating sessions. */
async function listSessions(services: Services): Promise<SessionSummary[]> {
  const [bots, chats] = await Promise.all([services.registry.list(), services.chats.list()])
  const directories = [
    ...bots.map((bot) => ({ directory: bot.workspace, botID: bot.id })),
    ...chats.map((chat) => ({ directory: chat.workspace, botID: chat.botID }))
  ]
  const results = await Promise.allSettled(
    directories.map((item) => services.port.sessions(item.directory, item.botID))
  )
  if (directories.length > 0 && results.every((result) => result.status === 'rejected')) {
    throw results[0].reason
  }
  const seen = new Set<string>()
  return results
    .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
    .filter((session) => {
      if (seen.has(session.id)) return false
      seen.add(session.id)
      return true
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

/** Read-only session reads: the transcript, and one reply's file changes. */
function registerReadHandlers(services: Services): void {
  ipcMain.handle('session:messages', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    return services.port.messages(sessionID)
  })

  ipcMain.handle('session:diff', async (_event, input: unknown) => {
    const { sessionID, from, to } = sessionIDSchema
      .extend({ from: z.string().optional(), to: z.string().optional() })
      .parse(input)
    return services.port.sessionDiff(sessionID, from, to)
  })
}

/** Register session lifecycle and prompt handlers. */
export function registerSessionHandlers(services: Services): void {
  registerReadHandlers(services)
  ipcMain.handle('session:list', () => listSessions(services))

  ipcMain.handle('session:create', async (_event, input: unknown) => {
    const parsed = createSessionSchema.parse(input)
    const bot = await requireBot(services, parsed.botID)
    const settings = await services.settings.read()
    const mode = parsed.spendMode ?? settings.defaultSpendMode
    const model =
      resolveModel(
        bot.profile,
        { freeModel: settings.defaultFreeModel, paidModel: settings.defaultPaidModel },
        mode
      ) ?? bot.model
    return services.port.createSession({
      botID: bot.id,
      directory: bot.workspace,
      title: parsed.title,
      agent: parsed.agent,
      model
    })
  })

  ipcMain.handle('session:prompt', async (_event, input: unknown) => {
    const parsed = promptSchema.parse(input)
    await services.port.prompt(parsed.sessionID, parsed.text, parsed.delivery)
  })

  ipcMain.handle('session:inbox', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    return services.port.inbox(sessionID)
  })

  ipcMain.handle('session:fork', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    return services.port.forkSession(sessionID)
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
    await services.chats.renameBySession(parsed.sessionID, parsed.title)
  })

  ipcMain.handle('session:moveToProject', async (_event, input: unknown) => {
    return services.chatRunner.moveToProject(moveSessionToProjectSchema.parse(input))
  })

  ipcMain.handle('session:remove', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    await services.port.removeSession(sessionID)
    await services.chats.removeBySession(sessionID)
  })
}

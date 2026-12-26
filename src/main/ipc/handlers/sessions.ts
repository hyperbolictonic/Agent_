import { ipcMain } from 'electron'
import { z } from 'zod'
import {
  createSessionSchema,
  inboxDeliverySchema,
  promptSchema,
  renameSessionSchema,
  sessionIDSchema,
  setAgentSchema,
  setModelSchema
} from '../../../shared/contracts'
import { createForkSchema, forgetForkSchema } from '../../../shared/fork-contracts'
import { moveSessionToProjectSchema } from '../../../shared/project-contracts'
import { resolveModel } from '../../../shared/agent-config'
import type { SessionSummary } from '../../../shared/types'
import type { Services } from '../../composition'
import { requireBot } from '../require-bot'
import { listSessions, sessionDirectories } from '../../sessions/owned'

/** List every workspace's sessions, so the sidebar sees one entry per session. */
async function allSessions(services: Services): Promise<SessionSummary[]> {
  const [bots, chats] = await Promise.all([services.registry.list(), services.chats.list()])
  return listSessions(services.port, sessionDirectories(bots, chats))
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

/**
 * Forks that remember their source. They sit beside `session:fork` so a caller
 * that needs the link uses these, while the plain copy stays available.
 */
function registerForkHandlers(services: Services): void {
  ipcMain.handle('session:createFork', async (_event, input: unknown) => {
    const { sessionID, mode } = createForkSchema.parse(input)
    return services.forkService.create({ sourceSessionID: sessionID, mode })
  })

  ipcMain.handle('session:listForks', () => services.forks.list())

  ipcMain.handle('session:forgetFork', async (_event, input: unknown) => {
    const { forkID } = forgetForkSchema.parse(input)
    await services.forks.forget(forkID)
  })
}

/** Queued-message reads and delivery changes for the session inbox. */
function registerInboxHandlers(services: Services): void {
  ipcMain.handle('session:inbox', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    return services.port.inbox(sessionID)
  })

  ipcMain.handle('session:inboxMessages', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    return services.port.inboxMessages(sessionID)
  })

  ipcMain.handle('session:setInboxDelivery', async (_event, input: unknown) => {
    const parsed = inboxDeliverySchema.parse(input)
    await services.port.setInboxDelivery(parsed.sessionID, parsed.inboxID, parsed.delivery)
  })

  ipcMain.handle('session:clearInbox', async (_event, input: unknown) => {
    const { sessionID } = sessionIDSchema.parse(input)
    return services.port.clearInbox(sessionID)
  })
}

/** Register session lifecycle and prompt handlers. */
export function registerSessionHandlers(services: Services): void {
  registerReadHandlers(services)
  registerForkHandlers(services)
  registerInboxHandlers(services)
  ipcMain.handle('session:list', () => allSessions(services))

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
    await services.port.prompt(parsed.sessionID, parsed.text, {
      id: parsed.id,
      delivery: parsed.delivery,
      files: parsed.files
    })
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

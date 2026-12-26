import type { OpenCodePort } from '../port'
import { OpenCodeAuth } from './auth'
import { OpenCodeCatalog } from './catalog'
import { compactSession } from './compact'
import { compactionState } from './compaction-state'
import { OpenCodeConnection } from './connection'
import { sessionDiff } from './diff'
import { OpenCodeEvents } from './events'
import { forkSession } from './fork'
import { clearInbox, compactionPending, inbox, inboxMessages, setInboxDelivery } from './inbox'
import { setInstruction } from './instructions'
import { moveSession } from './move'
import { clientMcp } from './mcp'
import { OpenCodePermissions } from './permissions'
import { OpenCodeSessions, sessionDirectory } from './sessions'
import { waitSession } from './wait'

/** Compose the OpenCode adapters into the port the supervisor consumes. */
export function createOpenCodeAdapter(
  serviceEnv?: () => Promise<Record<string, string>>
): OpenCodePort {
  const connection = new OpenCodeConnection(serviceEnv)
  const catalog = new OpenCodeCatalog(connection)
  const auth = new OpenCodeAuth(serviceEnv)
  const sessions = new OpenCodeSessions(connection)
  const permissions = new OpenCodePermissions(connection)
  const events = new OpenCodeEvents(connection)

  return {
    status: () => connection.status(),
    restartService: () => connection.restart(),
    models: (directory) => catalog.models(directory),
    agents: (directory) => catalog.agents(directory),
    mcpServers: (directory) => catalog.mcpServers(directory),
    startMcpAuth: (directory, server) => auth.start(directory, server),
    mcpAuthStatus: (directory, attempt) => auth.status(directory, attempt),
    completeMcpAuth: () => auth.complete(),
    cancelMcpAuth: (directory, attempt) => auth.cancel(directory, attempt),
    clientMcp: (name, tools, directory) => clientMcp(connection, name, tools, directory),
    sessionDirectory: (sessionID) => sessionDirectory(connection, sessionID),
    sessions: (directory, botID) => sessions.list(directory, botID),
    createSession: (input) => sessions.create(input),
    messages: (sessionID) => sessions.messages(sessionID),
    sessionDiff: (sessionID, from, to) => sessionDiff(connection, sessionID, from, to),
    prompt: (sessionID, text, options) => sessions.prompt(sessionID, text, options),
    inbox: (sessionID) => inbox(connection, sessionID),
    inboxMessages: (sessionID) => inboxMessages(connection, sessionID),
    setInboxDelivery: (sessionID, inboxID, delivery) =>
      setInboxDelivery(connection, sessionID, inboxID, delivery),
    forkSession: (sessionID) => forkSession(connection, sessionID),
    compactSession: (sessionID) => compactSession(connection, sessionID),
    waitSession: (sessionID) => waitSession(connection, sessionID),
    compactionPending: (sessionID) => compactionPending(connection, sessionID),
  clearInbox: (sessionID) => clearInbox(connection, sessionID),
    compactionState: (sessionID, messageID) => compactionState(connection, sessionID, messageID),
    interrupt: (sessionID) => sessions.interrupt(sessionID),
    setModel: (sessionID, model) => sessions.setModel(sessionID, model),
    setAgent: (sessionID, agent) => sessions.setAgent(sessionID, agent),
    moveSession: (sessionID, directory) => moveSession(connection, sessionID, directory),
    setInstruction: (sessionID, key, value) => setInstruction(connection, sessionID, key, value),
    renameSession: (sessionID, title) => sessions.rename(sessionID, title),
    removeSession: (sessionID) => sessions.remove(sessionID),
    pendingPermissions: (directory) => permissions.pending(directory),
    replyPermission: (sessionID, requestID, decision) =>
      permissions.reply(sessionID, requestID, decision),
    events: (signal) => events.subscribe(signal)
  }
}

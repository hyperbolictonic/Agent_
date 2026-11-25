import type { AppEvent } from './events'
import type { Bootstrap, Bot, ChatTurn, FileEntry, ModelRef, SessionSummary } from './types'

/** The narrow IPC surface exposed to the renderer as window.api. */
export interface DesktopApi {
  bootstrap(): Promise<Bootstrap>
  createBot(name: string): Promise<Bot>
  listSessions(botID: string): Promise<SessionSummary[]>
  createSession(input: { botID: string; title?: string }): Promise<SessionSummary>
  messages(sessionID: string): Promise<ChatTurn[]>
  prompt(input: { sessionID: string; text: string }): Promise<ChatTurn[]>
  interrupt(sessionID: string): Promise<void>
  setModel(input: { sessionID: string; model: ModelRef }): Promise<void>
  setAgent(input: { sessionID: string; agent: string }): Promise<void>
  removeSession(sessionID: string): Promise<void>
  replyPermission(input: {
    sessionID: string
    requestID: string
    decision: 'once' | 'always' | 'reject'
  }): Promise<void>
  listFiles(input: { botID: string; path?: string }): Promise<FileEntry[]>
  onEvent(listener: (event: AppEvent) => void): () => void
}

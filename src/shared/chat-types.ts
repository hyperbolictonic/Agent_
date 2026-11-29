import type { SessionSummary } from './types'
import type { SpendMode } from './spend'

/** Who can be handed work in a chat: an app agent or an OpenCode agent. */
export interface ChatParticipant {
  kind: 'agent' | 'opencode'
  /** Bot id for app agents, agent id for OpenCode agents. */
  id: string
  name: string
  /** What the coordinator calls them with, without the @. */
  handle: string
  description: string
  /** Which model slot this participant spends; app agents only. */
  spendMode?: SpendMode
}

/** A conversation with invited participants and its own workspace. */
export interface Chat {
  id: string
  name: string
  workspace: string
  sessionID: string
  /** The app agent that owns the session, for the session list. */
  botID: string
  /** The team brief written into the workspace, when the chat was seeded. */
  brief?: string
  participants: ChatParticipant[]
  createdAt: number
  updatedAt: number
}

/** A new chat plus the session that runs it. */
export interface CreatedChat {
  chat: Chat
  session: SessionSummary
}

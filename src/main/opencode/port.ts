import type { ClientMcpTool } from '@opencode/client/mcp'
import type { AppEvent } from '../../shared/events'
import type { TurnFileDiff } from '../../shared/git'
import type { McpAuthAttempt, McpAuthStatus, McpServerInfo } from '../../shared/mcp'
import type {
  MessageDelivery,
  PendingMessage,
  PromptOptions
} from '../../shared/prompt-types'
import type {
  AgentOption,
  ApprovalPart,
  ChatTurn,
  ModelOption,
  ModelRef,
  ServerStatus,
  SessionSummary
} from '../../shared/types'

/** What became of one admitted compaction, as its transcript message shows. */
export type CompactionState = 'completed' | 'failed' | 'running' | 'unknown'

/** A live client-MCP registration; closing it removes the tools. */
export interface ClientMcpHandle {
  close(): Promise<void>
}

/** What the app must provide to start a session. */
export interface CreateSessionRequest {
  botID: string
  directory: string
  title?: string
  agent?: string
  model?: ModelRef
}

/** The OpenCode surface the rest of main depends on; adapters implement it. */
export interface OpenCodePort {
  status(): Promise<ServerStatus>
  /** Stop and re-ensure the service so stored credentials reach its env. */
  restartService(): Promise<void>
  models(directory: string): Promise<ModelOption[]>
  agents(directory: string): Promise<AgentOption[]>
  sessions(directory: string, botID: string): Promise<SessionSummary[]>
  createSession(input: CreateSessionRequest): Promise<SessionSummary>
  messages(sessionID: string): Promise<ChatTurn[]>
  /** Files a reply changed, between the snapshots that message recorded. */
  sessionDiff(sessionID: string, from?: string, to?: string): Promise<TurnFileDiff[]>
  prompt(sessionID: string, text: string, options?: PromptOptions): Promise<void>
  /** Pending messages a session has not delivered yet. */
  inbox(sessionID: string): Promise<number>
  /** User messages waiting in a session's inbox, oldest first. */
  inboxMessages(sessionID: string): Promise<PendingMessage[]>
  /** Change a queued message's delivery mode; steering wakes the session. */
  setInboxDelivery(sessionID: string, inboxID: string, delivery: MessageDelivery): Promise<void>
  /** Copy a session's history into a child that can run separately. */
  forkSession(sessionID: string): Promise<{ id: string; title: string }>
  /** Admit a compaction and return the queued message's id. */
  compactSession(sessionID: string): Promise<{ id: string }>
  /** Resolve when the session's agent loop is idle, so steered work has run. */
  waitSession(sessionID: string): Promise<void>
  /** Whether a compaction is still queued, not yet delivered to the agent loop. */
  compactionPending(sessionID: string): Promise<boolean>
  /** Drop every queued message a session has not taken yet; returns how many. */
  clearInbox(sessionID: string): Promise<number>
  /** What became of the compaction message with this id. */
  compactionState(sessionID: string, messageID: string): Promise<CompactionState>
  interrupt(sessionID: string): Promise<void>
  setModel(sessionID: string, model: ModelRef): Promise<void>
  setAgent(sessionID: string, agent: string): Promise<void>
  moveSession(sessionID: string, directory: string): Promise<void>
  setInstruction(sessionID: string, key: string, value: string): Promise<void>
  renameSession(sessionID: string, title: string): Promise<void>
  removeSession(sessionID: string): Promise<void>
  pendingPermissions(directory: string): Promise<ApprovalPart[]>
  /** The MCP servers configured for one workspace, with their live status. */
  mcpServers(directory: string): Promise<McpServerInfo[]>
  /** Begin OAuth sign-in for one MCP server; the URL is opened by the caller. */
  startMcpAuth(directory: string, server: string): Promise<McpAuthAttempt>
  /** Where one sign-in attempt stands now. */
  mcpAuthStatus(
    directory: string,
    attempt: { integrationID: string; attemptID: string }
  ): Promise<McpAuthStatus>
  /** Hand the provider's code back to finish an attempt that asked for one. */
  completeMcpAuth(
    directory: string,
    attempt: { integrationID: string; attemptID: string },
    code: string
  ): Promise<void>
  /** Abandon an attempt; a finished or expired one cancels cleanly too. */
  cancelMcpAuth(
    directory: string,
    attempt: { integrationID: string; attemptID: string }
  ): Promise<void>
  /** Expose these tools to one session directory over client MCP. */
  clientMcp(name: string, tools: ClientMcpTool[], directory: string): Promise<ClientMcpHandle>
  /** The directory a session runs in, or null when it cannot be read. */
  sessionDirectory(sessionID: string): Promise<string | null>
  replyPermission(
    sessionID: string,
    requestID: string,
    decision: 'once' | 'always' | 'reject'
  ): Promise<void>
  events(signal: AbortSignal): AsyncIterable<AppEvent>
}

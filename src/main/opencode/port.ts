import type { ClientMcpTool } from '@opencode/client/mcp'
import type { AppEvent } from '../../shared/events'
import type { TurnFileDiff } from '../../shared/git'
import type { McpServerInfo } from '../../shared/mcp'
import type {
  AgentOption,
  ApprovalPart,
  ChatTurn,
  ModelOption,
  ModelRef,
  ServerStatus,
  SessionSummary
} from '../../shared/types'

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
  prompt(sessionID: string, text: string, delivery?: 'queue' | 'steer'): Promise<void>
  /** Pending messages a session has not delivered yet. */
  inbox(sessionID: string): Promise<number>
  /** Copy a session's history into a child that can run separately. */
  forkSession(sessionID: string): Promise<{ id: string; title: string }>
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

import type { AppEvent } from '../../../shared/events'
import type {
  MessageDelivery,
  PendingMessage,
  PromptFile
} from '../../../shared/prompt-types'
import type {
  AgentIconRef,
  AgentOption,
  ApprovalPart,
  Bot,
  ChatTurn,
  ModelOption,
  ModelRef,
  ServerStatus,
  SessionSummary
} from '../../../shared/types'
import type { WorkspaceInfo } from '../../../shared/workspace'
import type { ReplyHighlight, ReplyTextSize } from '../../../shared/reply-text-settings'
import type { TerminalPalette } from '../../../shared/settings'
import type { McpServerConfig, McpTransport } from '../../../shared/mcp'
import type { RunState } from './event-reducer'

/** The reply the composer is quoting: which session, who said it, and the text. */
export interface QuotedReply {
  sessionID: string
  turnID: string
  name: string
  text: string
  /** A whole reply, or a selected passage from the transcript or a viewer. */
  source?: 'reply' | 'selection'
}

/** A partial update to an agent profile. */
export interface BotProfilePatch {
  roleID?: string
  freeModel?: ModelRef | null
  paidModel?: ModelRef | null
  skillIDs?: string[]
  description?: string
  persona?: string
  method?: string
  output?: string
  steps?: number | null
}

/** A partial update to an agent. */
export interface BotUpdate {
  color?: string
  avatar?: AgentIconRef | null
  avatarBackground?: string | null
  profile?: BotProfilePatch
}

/** Every page reachable from the settings rail. */
export type SettingsTab =
  | 'general'
  | 'appearance'
  | 'toolbox'
  | 'roles'
  | 'avatars'
  | 'teams'
  | 'projects'
  | 'modules'
  | 'mcp'

/** The order sessions can be sorted in the Sessions view. */
export type SessionSort = 'recent' | 'project' | 'alphabetical' | 'reverse'

/** The status facet applied on top of search, projects, and agents. */
export type SessionStatusFilter = 'all' | 'running' | 'attention' | 'unread'

/** The active facets for the Sessions list. */
export interface SessionFacets {
  agents: string[]
  projects: string[]
  status: SessionStatusFilter
}

/** An empty facet set: every session is shown. */
export const EMPTY_SESSION_FACETS: SessionFacets = {
  agents: [],
  projects: [],
  status: 'all'
}

/** The renderer app state contract. */
export interface AppState {
  status: ServerStatus
  bots: Bot[]
  models: ModelOption[]
  agents: AgentOption[]
  activeBotID: string | null
  selectedAgentID: string | null
  sessions: SessionSummary[]
  activeSessionID: string | null
  turns: Record<string, ChatTurn[]>
  run: Record<string, RunState>
  approvals: Record<string, ApprovalPart>
  /** Undelivered follow-up messages per session, oldest first. */
  inbox: Record<string, PendingMessage[]>
  sidebarView: string
  toolPanelTab: string
  selectedFile: string | null
  /** The message each session's composer is quoting, keyed by session id. */
  quotes: Record<string, QuotedReply>
  moduleOverrides: Record<string, boolean>
  settingsOpen: boolean
  settingsSection: SettingsTab
  newSessionOpen: boolean
  showOpenCodeAgents: boolean
  /** Terminal ANSI palette, persisted with settings. */
  terminalPalette: TerminalPalette
  /** Text size for Thinking headers and notes in agent replies. */
  thinkingTextSize: ReplyTextSize
  /** Text size for tool rows, drawers and output in agent replies. */
  toolTextSize: ReplyTextSize
  /** Highlight colour for headings, labels, emphasis and list markers in replies. */
  replyHighlight: ReplyHighlight
  /** Keep the app and scheduler alive in the tray when the window closes. */
  keepRunningInTray: boolean
  /** Show the Toolbox shortcut in the far-left nav; the Toolbox stays in Settings. */
  toolboxShortcut: boolean
  /** Every app-owned MCP server, enabled or not, persisted with settings. */
  mcpServers: McpServerConfig[]
  workspaceInfo: WorkspaceInfo | null
  sessionQuery: string
  sessionFacets: SessionFacets
  sessionSort: SessionSort
  appVersion: string
  error: string | null
  /** One transient line the whole app shares; it clears itself or by the user. */
  notice: string | null
  initialised: boolean

  init(): Promise<void>
  refresh(): Promise<void>
  refreshSessions(): Promise<void>
  selectBot(botID: string): Promise<void>
  setSelectedAgentID(botID: string | null): void
  createBot(name: string, instructions?: string): Promise<void>
  updateBot(botID: string, patch: BotUpdate): Promise<void>
  selectSession(sessionID: string): Promise<void>
  openSession(session: SessionSummary): Promise<void>
  createSession(
    botID?: string,
    agent?: string,
    options?: { spendMode?: 'free' | 'paid' }
  ): Promise<void>
  removeSession(sessionID: string): Promise<void>
  /** Send a message to the active session, as a queued follow-up while it runs. */
  send(text: string, files?: PromptFile[]): Promise<void>
  /** Send a message to another session, keeping that session's context. */
  sendToSession(sessionID: string, text: string, delivery?: MessageDelivery): Promise<void>
  /** Read the session's undelivered follow-up messages from the server. */
  loadInbox(sessionID: string): Promise<void>
  /** Change a pending follow-up's delivery mode, restoring it if the call fails. */
  setInboxDelivery(sessionID: string, inboxID: string, delivery: MessageDelivery): Promise<void>
  interrupt(): Promise<void>
  setModel(model: ModelRef): Promise<void>
  setAgent(agent: string): Promise<void>
  renameSession(sessionID: string, title: string): Promise<void>
  loadApprovals(): Promise<void>
  reloadTurns(sessionID: string): Promise<void>
  resolveApproval(id: string, decision: 'once' | 'always' | 'reject'): Promise<void>
  setSidebarView(view: string): void
  setToolPanelTab(tab: string): void
  selectFile(path: string | null): void
  quoteReply(quote: QuotedReply): void
  /** Drop one session's quote; every other session keeps theirs. */
  clearQuote(sessionID: string): void
  setSettingsOpen(open: boolean): void
  setSettingsSection(section: SettingsTab): void
  setNewSessionOpen(open: boolean): void
  setShowOpenCodeAgents(enabled: boolean): Promise<void>
  setTerminalPalette(palette: TerminalPalette): Promise<void>
  setReplyTextSize(target: 'thinking' | 'tools', size: ReplyTextSize): Promise<void>
  setReplyHighlight(highlight: ReplyHighlight): Promise<void>
  setKeepRunningInTray(enabled: boolean): Promise<void>
  setToolboxShortcut(enabled: boolean): Promise<void>
  setMcpServerEnabled(name: string, enabled: boolean): Promise<void>
  addMcpServer(input: {
    name: string
    title?: string
    transport: McpTransport
    command?: string
    url?: string
    environment?: Record<string, string>
  }): Promise<void>
  applyMcpPreset(id: string, selection?: Array<{ name: string; scope?: string[] }>): Promise<void>
  setMcpPresetEnabled(id: string, enabled: boolean): Promise<void>
  setMcpClientId(id: string, clientId: string): Promise<void>
  setWorkspaceRoot(root: string | null): Promise<void>
  setImagesRoot(root: string | null): Promise<void>
  setSessionQuery(query: string): void
  setSessionFacets(facets: SessionFacets): void
  setSessionSort(sort: SessionSort): void
  loadSettings(): Promise<void>
  setModuleEnabled(id: string, enabled: boolean): Promise<void>
  apply(event: AppEvent): void
  clearError(): void
  /** Surface a refusal or failure in the composer's error banner. */
  fail(message: string): void
  /** Show one transient notice; it replaces any current one and restarts its timer. */
  notify(text: string): void
  /** Drop the notice at once, whether it expired or the user dismissed it. */
  clearNotice(): void
}

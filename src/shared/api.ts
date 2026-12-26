import type { AppEvent } from './events'
import type { CreatedFork, SessionFork, SessionForkMode } from './fork-types'
import type {
  TerminalAttachInput,
  TerminalCreateInput,
  TerminalActivityEvent,
  TerminalDataEvent,
  TerminalExitEvent,
  TerminalOpened,
  TerminalTabInfo,
  TerminalTarget
} from './terminal'
import type { GitChangesResult, GitDiff, TurnFileDiff } from './git'
import type {
  McpAuthAttempt,
  McpAuthStatus,
  McpOpenCodeServer,
  McpServerInfo,
  McpTransport
} from './mcp'
import type { CredentialProfile, EnvRequirement } from './oauth'
import type {
  ConvertSessionInput,
  CreateChatInput,
  UpdateChatParticipantsInput
} from './chat-contracts'
import type { Chat, CreatedChat } from './chat-types'
import type { CreateRoleInput, UpdateRoleInput } from './role-contracts'
import type { ReplyHighlight, ReplyTextSize } from './reply-text-settings'
import type { Settings, SetAgentDefaultsInput, TerminalPalette } from './settings'
import type { CreateTeamInput, UpdateTeamInput } from './team-contracts'
import type { Team } from './team-types'
import type {
  CreateProjectInput,
  MoveSessionToProjectInput,
  RemoveProjectInput,
  UpdateProjectInput
} from './project-contracts'
import type { Project } from './project-types'
import type { FileInfo, FileReadResult, WorkspaceFileRef, WorkspaceInfo } from './workspace'
import type {
  CreateScheduleInput,
  EstimateScheduleInput,
  Schedule,
  ScheduleEstimate,
  ScheduleRun,
  UpdateScheduleInput
} from './schedule-types'
import type {
  DecideScheduleProposalInput,
  RepinScheduleProposalInput,
  ScheduleProposal,
  ScheduleProposalStatus
} from './schedule-proposal-types'
import type {
  AgentIconRef,
  AgentRole,
  ApprovalPart,
  Bootstrap,
  Bot,
  ChatTurn,
  FileEntry,
  ModelRef,
  SessionSummary
} from './types'
import type { MessageDelivery, PendingMessage, PromptFile } from './prompt-types'
import type {
  CheckToolInput,
  CreateToolInput,
  DecideToolProposalInput,
  RunToolInput,
  SearchToolsInput,
  ToolCheck,
  ToolDetail,
  ToolManifest,
  ToolMatch,
  ToolProposal,
  ToolProposalStatus,
  ToolProposalSummary,
  ToolRunResult,
  ToolSummary,
  UpdateToolInput
} from './tool-types'

/** The narrow IPC surface exposed to the renderer as window.api. */
export interface DesktopApi {
  bootstrap(): Promise<Bootstrap>
  getSettings(): Promise<Settings>
  workspaceInfo(): Promise<WorkspaceInfo>
  chooseWorkspaceFolder(): Promise<string | null>
  setWorkspaceRoot(input: { root: string | null }): Promise<Settings>
  /** The folder generated images belong in; null restores the default. */
  setImagesRoot(input: { root: string | null }): Promise<Settings>
  setModule(input: { id: string; enabled: boolean }): Promise<Settings>
  setShowOpenCodeAgents(input: { enabled: boolean }): Promise<Settings>
  setAvatarPack(input: { id: string; enabled: boolean }): Promise<Settings>
  setDefaultAvatarPack(input: { id: string }): Promise<Settings>
  setDefaultAvatarBackground(input: { color: string | null }): Promise<Settings>
  setAgentDefaults(input: SetAgentDefaultsInput): Promise<Settings>
  setTerminalPalette(input: { palette: TerminalPalette }): Promise<Settings>
  setReplyTextSize(input: { target: 'thinking' | 'tools'; size: ReplyTextSize }): Promise<Settings>
  setReplyHighlight(input: { highlight: ReplyHighlight }): Promise<Settings>
  setKeepRunningInTray(input: { enabled: boolean }): Promise<Settings>
  setToolboxShortcut(input: { enabled: boolean }): Promise<Settings>
  setMcpServerEnabled(input: { name: string; enabled: boolean }): Promise<Settings>
  /** Servers installed in OpenCode's own config, with the app's disable choice. */
  discoverMcpServers(): Promise<McpOpenCodeServer[]>
  setMcpDiscoveredEnabled(input: { name: string; enabled: boolean }): Promise<Settings>
  addMcpServer(input: {
    name: string
    title?: string
    transport: McpTransport
    command?: string
    url?: string
    environment?: Record<string, string>
  }): Promise<Settings>
  applyMcpPreset(input: {
    id: string
    selection?: Array<{ name: string; scope?: string[] }>
  }): Promise<Settings>
  setMcpPresetEnabled(input: { id: string; enabled: boolean }): Promise<Settings>
  /** Store the public client ID a preset's servers sign in with; not a secret. */
  setMcpClientId(input: { id: string; clientId: string }): Promise<Settings>
  /** OAuth client credentials for remote MCP servers; secrets are write-only. */
  listCredentials(): Promise<CredentialProfile[]>
  saveCredential(input: {
    id?: string
    provider: 'google'
    label: string
    clientId: string
    secret: string
  }): Promise<CredentialProfile>
  removeCredential(input: { id: string }): Promise<void>
  /** Which env vars each static server needs, and whether they resolve. */
  mcpEnvStatus(input?: { presetID?: string }): Promise<EnvRequirement[]>
  openExternal(url: string): Promise<void>
  listSchedules(): Promise<Schedule[]>
  createSchedule(input: CreateScheduleInput): Promise<Schedule>
  updateSchedule(input: UpdateScheduleInput): Promise<Schedule>
  deleteSchedule(id: string, deleteSessions?: boolean): Promise<void>
  runScheduleNow(id: string): Promise<Schedule>
  listScheduleRuns(id: string): Promise<ScheduleRun[]>
  markScheduleNotificationsRead(id: string): Promise<Schedule>
  nextScheduleRun(cron: string): Promise<number | null>
  /** Project a schedule's per-run and monthly cost before it is saved. */
  estimateSchedule(input: EstimateScheduleInput): Promise<ScheduleEstimate>
  /** Agent schedule proposals waiting for review, newest first. */
  listScheduleProposals(status?: ScheduleProposalStatus): Promise<ScheduleProposal[]>
  /** One proposal, for the review dialog. */
  getScheduleProposal(id: string): Promise<ScheduleProposal | null>
  /** Move a pending tool proposal onto the tool's current version. */
  repinScheduleProposal(input: RepinScheduleProposalInput): Promise<ScheduleProposal>
  /** Approve through the scheduler's create path, or reject without scheduling. */
  decideScheduleProposal(input: DecideScheduleProposalInput): Promise<Schedule | null>
  listTools(includeArchived?: boolean): Promise<ToolSummary[]>
  /** Weighted lexical discovery over tool metadata; no model call. */
  searchTools(input: SearchToolsInput): Promise<ToolMatch[]>
  /** Reuse/ambiguous/new verdict plus suggested category and tags, before creating. */
  checkTool(input: CheckToolInput): Promise<ToolCheck>
  getTool(id: string): Promise<ToolDetail | null>
  createTool(input: CreateToolInput): Promise<ToolManifest>
  updateTool(input: UpdateToolInput): Promise<ToolManifest>
  archiveTool(id: string): Promise<ToolManifest>
  restoreTool(id: string): Promise<ToolManifest>
  runTool(input: RunToolInput): Promise<ToolRunResult>
  /** Agent proposals waiting for review; code-free rows, newest first. */
  listToolProposals(status?: ToolProposalStatus): Promise<ToolProposalSummary[]>
  /** One proposal with its code, for the review dialog. */
  getToolProposal(id: string): Promise<ToolProposal | null>
  /** Approve through the create/update path, or reject without writing a tool. */
  decideToolProposal(input: DecideToolProposalInput): Promise<ToolManifest | null>
  onSchedulesChanged(listener: () => void): () => void
  listRoles(): Promise<AgentRole[]>
  createRole(input: CreateRoleInput): Promise<AgentRole>
  updateRole(input: UpdateRoleInput): Promise<AgentRole>
  removeRole(id: string): Promise<AgentRole[]>
  listTeams(): Promise<Team[]>
  createTeam(input: CreateTeamInput): Promise<Team>
  updateTeam(input: UpdateTeamInput): Promise<Team>
  removeTeam(id: string): Promise<Team[]>
  listProjects(): Promise<Project[]>
  writeHandoff(input: { directory: string; content: string }): Promise<void>
  createProject(input: CreateProjectInput): Promise<Project>
  updateProject(input: UpdateProjectInput): Promise<Project>
  removeProject(input: RemoveProjectInput): Promise<Project[]>
  listChats(): Promise<Chat[]>
  createChat(input: CreateChatInput): Promise<CreatedChat>
  convertSession(input: ConvertSessionInput): Promise<Chat>
  updateChatParticipants(input: UpdateChatParticipantsInput): Promise<Chat>
  removeChat(id: string): Promise<Chat[]>
  createBot(input: { name: string; instructions?: string }): Promise<Bot>
  updateBot(input: {
    botID: string
    color?: string
    avatar?: AgentIconRef | null
    avatarBackground?: string | null
  }): Promise<Bot>
  listSessions(): Promise<SessionSummary[]>
  createSession(input: {
    botID: string
    title?: string
    agent?: string
    spendMode?: 'free' | 'paid'
  }): Promise<SessionSummary>
  messages(sessionID: string): Promise<ChatTurn[]>
  sessionDiff(input: { sessionID: string; from?: string; to?: string }): Promise<TurnFileDiff[]>
  prompt(input: {
    sessionID: string
    id?: string
    text: string
    delivery?: MessageDelivery
    files?: PromptFile[]
  }): Promise<void>
  /** Count every item waiting in a session's inbox, including non-message work. */
  inbox(sessionID: string): Promise<number>
  /** User messages waiting in a session's inbox, oldest first. */
  inboxMessages(sessionID: string): Promise<PendingMessage[]>
  /** Change a pending message's delivery; steering delivers it at the next step. */
  setInboxDelivery(input: {
    sessionID: string
    inboxID: string
    delivery: MessageDelivery
  }): Promise<void>
  /** Drop queued messages a session has not taken yet; returns how many went. */
  clearInbox(sessionID: string): Promise<number>
  forkSession(sessionID: string): Promise<{ id: string; title: string }>
  /** Copy a session, remember where it came from, and report the mode that applies. */
  createFork(input: { sessionID: string; mode: SessionForkMode }): Promise<CreatedFork>
  /** Every fork this app recorded a source for. */
  listForks(): Promise<SessionFork[]>
  /** Drop one fork's source link without touching the fork itself. */
  forgetFork(input: { forkID: string }): Promise<void>
  interrupt(sessionID: string): Promise<void>
  setModel(input: { sessionID: string; model: ModelRef }): Promise<void>
  setAgent(input: { sessionID: string; agent: string }): Promise<void>
  renameSession(input: { sessionID: string; title: string }): Promise<void>
  moveSessionToProject(input: MoveSessionToProjectInput): Promise<Chat>
  removeSession(sessionID: string): Promise<void>
  listPermissions(botID: string): Promise<ApprovalPart[]>
  replyPermission(input: {
    sessionID: string
    requestID: string
    decision: 'once' | 'always' | 'reject'
  }): Promise<void>
  listFiles(
    input: { botID: string; path?: string } | { chatID: string; path?: string }
  ): Promise<FileEntry[]>
  readFile(
    input: { botID: string; path: string } | { chatID: string; path: string }
  ): Promise<FileReadResult>
  /** Size and type only, so the header can show a size without decoding. */
  workspaceFileInfo(input: WorkspaceFileRef): Promise<FileInfo>
  /** Opens one workspace file with the OS handler; folders are refused. */
  openWorkspaceFile(input: WorkspaceFileRef): Promise<void>
  /** Shows one workspace file or folder selected in its parent folder. */
  revealWorkspaceItem(input: WorkspaceFileRef): Promise<void>
  listMcpServers(input: { botID: string } | { chatID: string }): Promise<McpServerInfo[]>
  /**
   * Signs in to one brokered server. The app owns this flow, so the token never
   * leaves the keychain and no plaintext is written.
   */
  authorizeMcpBroker(input: { name: string; presetID?: string }): Promise<void>
  /** Whether a brokered server holds a refresh token, and when access expires. */
  mcpBrokerStatus(input: {
    name: string
    presetID?: string
  }): Promise<{ authorised: boolean; expiresAt: number | null }>
  /** Begins OAuth sign-in for one server and returns where the user must go. */
  startMcpAuth(
    input: { botID: string; server: string } | { chatID: string; server: string }
  ): Promise<McpAuthAttempt>
  /** Polls one sign-in attempt until it completes, fails or expires. */
  mcpAuthStatus(
    input:
      | { botID: string; integrationID: string; attemptID: string }
      | { chatID: string; integrationID: string; attemptID: string }
  ): Promise<McpAuthStatus>
  /** Submits the code a provider showed, finishing the attempt. */
  completeMcpAuth(
    input:
      | { botID: string; integrationID: string; attemptID: string; code: string }
      | { chatID: string; integrationID: string; attemptID: string; code: string }
  ): Promise<void>
  /** Abandons an attempt the user walked away from. */
  cancelMcpAuth(
    input:
      | { botID: string; integrationID: string; attemptID: string }
      | { chatID: string; integrationID: string; attemptID: string }
  ): Promise<void>
  listGitChanges(input: { botID: string } | { chatID: string }): Promise<GitChangesResult>
  gitDiff(
    input: { botID: string; path: string } | { chatID: string; path: string }
  ): Promise<GitDiff>
  listTerminals(target: TerminalTarget): Promise<TerminalTabInfo[]>
  ensureTerminal(input: TerminalCreateInput): Promise<TerminalOpened>
  createTerminal(input: TerminalCreateInput): Promise<TerminalOpened>
  attachTerminal(input: TerminalAttachInput): Promise<TerminalOpened>
  renameTerminal(input: { id: string; title: string }): Promise<void>
  previewTerminal(id: string): Promise<string>
  closeTerminal(id: string): void
  writeTerminal(input: { id: string; data: string }): void
  resizeTerminal(input: { id: string; cols: number; rows: number }): void
  detachTerminal(input: { id: string; attachID: string }): void
  restartTerminal(input: { id: string; attachID: string }): Promise<TerminalOpened | null>
  onTerminalData(listener: (event: TerminalDataEvent) => void): () => void
  onTerminalExit(listener: (event: TerminalExitEvent) => void): () => void
  onTerminalActivity(listener: (event: TerminalActivityEvent) => void): () => void
  onEvent(listener: (event: AppEvent) => void): () => void
}

/** Lifecycle of the OpenCode connection shown in the UI. */
export type ConnectionStatus = 'starting' | 'connected' | 'degraded' | 'disconnected'

/** Connection state plus the server identity when known. */
export interface ServerStatus {
  status: ConnectionStatus
  url?: string
  version?: string
  error?: string
}

/** A provider/model pair used by sessions and prompts. */
export interface ModelRef {
  providerID: string
  id: string
  variant?: string
}

/** A model as offered by the picker. */
export interface ModelOption {
  providerID: string
  id: string
  name: string
  type: string
  /** Provider-defined variants, such as reasoning effort. */
  variants?: string[]
  /** Standard-tier prices in USD per million tokens. */
  pricing?: { input: number; output: number; cacheRead: number; cacheWrite: number }
}

/** An agent as offered by the picker. */
export interface AgentOption {
  id: string
  name: string
  description?: string
  mode: string
}

/** A bundled role icon chosen for an agent avatar. */
export interface AgentIconRef {
  kind: 'icon'
  pack: string
  role: string
}

/** A permission for one tool capability. */
export type ToolPermission = 'allow' | 'ask' | 'deny'

/** What an agent is on top of its identity: a role, two model slots, and skills. */
export interface AgentProfile {
  /** Base role from the roles library. */
  roleID: string
  /** Model used when a chat spends nothing. */
  freeModel?: ModelRef
  /** Model used when a chat is set to paid. */
  paidModel?: ModelRef
  /** Extra capabilities on top of the role. */
  skillIDs: string[]
  /** When to delegate to this agent, shown to the coordinating model. */
  description?: string
  /** Voice and stance, above the role's baseline. */
  persona?: string
  /** How the agent works a task. */
  method?: string
  /** The shape of its answer. */
  output?: string
  /** Optional cap on model steps per turn. */
  steps?: number
}

/** A reusable agent role with default instructions and tool access. */
export interface AgentRole {
  id: string
  name: string
  summary: string
  iconRole: string
  instructions: string
  toolPolicy: Record<string, ToolPermission>
  skillIDs: string[]
  builtin: boolean
}

/** A persisted bot with its workspace location. */
export interface Bot {
  id: string
  name: string
  color: string
  createdAt: number
  workspace: string
  model?: ModelRef
  profile: AgentProfile
  avatar?: AgentIconRef
  avatarBackground?: string | null
}

/** The session fields the sidebar and top bar need. */
export interface SessionSummary {
  id: string
  botID: string
  title: string
  createdAt: number
  updatedAt: number
  parentID?: string
  agent?: string
  model?: ModelRef
  outcome?: 'succeeded' | 'failed' | 'interrupted'
}

/** Assistant text, streaming or complete. */
export interface TextPart {
  type: 'text'
  id: string
  text: string
  streaming: boolean
}

/** Assistant reasoning, collapsed in the transcript. */
export interface ReasoningPart {
  type: 'reasoning'
  id: string
  text: string
  streaming: boolean
}

/** The visible lifecycle of a tool call. */
export type ToolStatus = 'streaming' | 'running' | 'completed' | 'error'

/** One tool call in the transcript. */
export interface ToolPart {
  type: 'tool'
  id: string
  name: string
  status: ToolStatus
  input?: unknown
  output?: string
  error?: string
  /**
   * Images the tool returned, in the order it listed them. `src` is a `data:`
   * URI or a path relative to the session's workspace; `path` is the absolute
   * file path when the image is a real file, so it can be copied.
   */
  images?: Array<{ src: string; name?: string; path?: string }>
}

/** One pending or answered permission request. */
export interface ApprovalPart {
  type: 'approval'
  id: string
  sessionID: string
  action: string
  resources: string[]
  message?: string
  decision?: 'allow' | 'deny'
}

/** Any renderable piece of an assistant turn. */
export type Part = TextPart | ReasoningPart | ToolPart | ApprovalPart

/** One user or assistant turn in a session. */
export interface ChatTurn {
  id: string
  role: 'user' | 'assistant' | 'system'
  createdAt: number
  parts: Part[]
  agent?: string
  model?: ModelRef
  /** The workspace snapshots this reply ran between, when OpenCode kept them. */
  snapshot?: { start?: string; end?: string; files?: string[] }
  /** Names of the files attached to a user message, in order. */
  files?: string[]
  /** Provider-reported cost and tokens, when this turn has them. */
  usage?: {
    /** The turn's charge in USD, when the provider reports one. */
    cost?: number
    input: number
    output: number
    reasoning: number
    cacheRead: number
    cacheWrite: number
  }
}

/** One entry in the workspace file pane. */
export interface FileEntry {
  name: string
  path: string
  type: 'file' | 'directory'
  size?: number
}

/** The initial payload the renderer needs to start. */
export interface Bootstrap {
  status: ServerStatus
  version: string
  bots: Bot[]
  models: ModelOption[]
  agents: AgentOption[]
}

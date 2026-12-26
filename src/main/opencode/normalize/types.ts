/** The minimal event shape the normalizer reads from OpenCode. */
export interface RawEvent {
  type: string
  data?: Record<string, unknown>
}

/** The session fields the sidebar actually uses. */
export interface RawSessionInfo {
  id: string
  parentID?: string
  agent?: string
  model?: { providerID: string; id: string; variant?: string }
  title?: string
  outcome?: 'succeeded' | 'failed' | 'interrupted'
  time: { created: number; updated: number }
}

/** The tool-state fields shared by live events and persisted messages. */
export interface RawToolState {
  status: 'streaming' | 'running' | 'completed' | 'error'
  input?: unknown
  content?: Array<{ type: string; text?: string; uri?: string; mime?: string; name?: string | null }>
  error?: { message?: string }
}

/** One assistant content block: text, reasoning, or tool. */
export interface RawAssistantContent {
  type: 'text' | 'reasoning' | 'tool'
  text?: string
  id?: string
  name?: string
  state?: RawToolState
}

/** A persisted user message. */
export interface RawUserMessage {
  id: string
  type: 'user'
  text: string
  time: { created: number }
  files?: Array<{ name?: string }>
}

/** A persisted assistant message and its content blocks. */
export interface RawAssistantMessage {
  id: string
  type: 'assistant'
  agent?: string
  model?: { providerID: string; id: string; variant?: string }
  time: { created: number }
  content: RawAssistantContent[]
  snapshot?: { start?: string; end?: string; files?: string[] }
  /** The provider's charge for this message in USD, when it reports one. */
  cost?: number
  /** Token counts for this message, when the provider reports them. */
  tokens?: {
    input: number
    output: number
    reasoning: number
    cache: { read: number; write: number }
  }
}

/** Any persisted message the normalizer may encounter. */
export type RawMessage = RawUserMessage | RawAssistantMessage | { id: string; type: string }

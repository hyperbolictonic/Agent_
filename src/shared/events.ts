import type { ApprovalPart, ServerStatus, ToolStatus } from './types'

/** A partial tool update merged into an existing tool part. */
export interface ToolUpdate {
  id: string
  name?: string
  status?: ToolStatus
  input?: unknown
  output?: string
  error?: string
}

/** The normalized event union the renderer consumes. */
export type AppEvent =
  | { type: 'server.status'; status: ServerStatus }
  | { type: 'sessions.changed' }
  | { type: 'teams.changed' }
  | { type: 'text.delta'; sessionID: string; messageID: string; ordinal: number; delta: string }
  | { type: 'text.ended'; sessionID: string; messageID: string }
  | {
      type: 'reasoning.delta'
      sessionID: string
      messageID: string
      ordinal: number
      delta: string
    }
  | { type: 'reasoning.ended'; sessionID: string; messageID: string }
  | { type: 'tool.update'; sessionID: string; messageID: string; part: ToolUpdate }
  | {
      type: 'run.status'
      sessionID: string
      status: 'running' | 'succeeded' | 'failed' | 'interrupted'
    }
  | { type: 'approval.requested'; approval: ApprovalPart }
  | { type: 'approval.resolved'; sessionID: string; requestID: string; decision: 'allow' | 'deny' }
  | { type: 'error'; message: string }

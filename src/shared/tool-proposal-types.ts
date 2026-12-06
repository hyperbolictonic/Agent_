import type { ToolInputs, ToolOutput, ToolRuntime, ToolVerdict } from './tool-base-types'

/** Whether a proposal creates a tool or changes an existing one. */
export type ToolProposalKind = 'new' | 'version'

/** Where a proposal stands after review. */
export type ToolProposalStatus = 'pending' | 'approved' | 'rejected'

/** An agent's proposed tool, waiting for a person to review the code. */
export interface ToolProposal {
  id: string
  kind: ToolProposalKind
  toolID: string
  /** For a version proposal, the tool version it was based on; null for new. */
  baseVersion: number | null
  name: string
  description: string
  category: string
  tags: string[]
  runtime: ToolRuntime
  entry: string
  inputs: ToolInputs
  output: ToolOutput
  code: string
  reason: string | null
  verdict: ToolVerdict
  candidateID: string | null
  score: number | null
  sessionID: string | null
  createdAt: number
  status: ToolProposalStatus
  decidedAt: number | null
}

/** A list row without the code; codeBytes lets the UI show size. */
export interface ToolProposalSummary extends Omit<ToolProposal, 'code'> {
  codeBytes: number
}

/** An agent's request to propose a new tool or a new version, before review. */
export interface ProposeToolInput {
  kind: ToolProposalKind
  /** Desired slug for a new tool, or the existing id for a version. */
  id: string
  name?: string
  description?: string
  category?: string
  tags?: string[]
  runtime?: ToolRuntime
  entry?: string
  code?: string
  inputs?: ToolInputs
  output?: ToolOutput
  /** Why the agent proposes this; shown to the reviewer and recorded on approval. */
  reason?: string
  /** The calling session, when the proposal came through the bridge. */
  sessionID?: string
}

/** A reviewer's approve or reject decision on one pending proposal. */
export interface DecideToolProposalInput {
  id: string
  decision: 'approve' | 'reject'
}

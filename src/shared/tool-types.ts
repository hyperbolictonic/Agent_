import type { ToolInputs, ToolOutput, ToolRuntime, ToolVerdict } from './tool-base-types'

export type {
  ToolInputs,
  ToolOutput,
  ToolProperty,
  ToolRuntime,
  ToolVerdict
} from './tool-base-types'

/** Whether a tool is available to every project or scoped to one. */
export type ToolScope = 'global' | 'project'

/** The persisted contract of one versioned tool, stored beside its code. */
export interface ToolManifest {
  id: string
  name: string
  description: string
  /** One controlled category, e.g. "image/transform". */
  category: string
  /** Normalised tags; see taxonomy. */
  tags: string[]
  runtime: ToolRuntime
  entry: string
  inputs: ToolInputs
  output: ToolOutput
  version: number
  /** sha256 of the entry file's bytes, hex. */
  hash: string
  scope: ToolScope
  projectID?: string
  createdBy?: { botID?: string; sessionID?: string }
  dependencies: string[]
  secrets: string[]
  createdAt: number
  updatedAt: number
  archivedAt: number | null
}

/** One tool's lifetime counters, aggregated across versions. */
export interface ToolUsage {
  calls: number
  successes: number
  failures: number
  lastUsedAt: number | null
  avgDurationMs: number
}

/** The short list row the Toolbox shows without reading any code. */
export interface ToolSummary {
  id: string
  name: string
  description: string
  category: string
  tags: string[]
  runtime: ToolRuntime
  version: number
  archivedAt: number | null
  updatedAt: number
  /** Lifetime counters, or null when only the manifest file was read. */
  usage: ToolUsage | null
}

/** One tool plus its current entry code, for the detail view and editing. */
export interface ToolDetail {
  manifest: ToolManifest
  code: string
}

/** The bounded record of one run, whether it succeeded, failed or timed out. */
export interface ToolRunResult {
  toolID: string
  version: number
  hash: string
  ok: boolean
  exitCode: number | null
  timedOut: boolean
  durationMs: number
  stdout: string
  stderr: string
  truncated: boolean
  startedAt: number
}

/** A ranked search hit with the fields that made it match. */
export interface ToolMatch {
  summary: ToolSummary
  /** 0..1; 0.70 reuse, 0.35 ambiguous. */
  score: number
  /** Short reasons such as "tag:resize" or "name:image". */
  reasons: string[]
}

/** The reuse verdict for a proposed tool, with suggestions for the form. */
export interface ToolCheck {
  verdict: ToolVerdict
  score: number
  matches: ToolMatch[]
  suggestedCategory: { id: string; label: string } | null
  suggestedTags: string[]
}

/** A discovery query with optional taxonomy filters. */
export interface SearchToolsInput {
  query: string
  category?: string
  tags?: string[]
  includeArchived?: boolean
  limit?: number
}

/** A proposed tool's name and description, checked against the existing toolbox. */
export interface CheckToolInput {
  name: string
  /** Long text that must not dilute the name's own signal. */
  description?: string
  category?: string
}

/** A deliberate decision to create a tool despite a close match. */
export interface ToolReuseOverride {
  reason: string
  candidateID?: string
}

/** A request to write a new tool at version 1. */
export interface CreateToolInput {
  id: string
  name: string
  description: string
  category: string
  tags: string[]
  runtime: ToolRuntime
  entry: string
  code: string
  inputs?: ToolManifest['inputs']
  output?: ToolOutput
  createdBy?: { botID?: string; sessionID?: string }
  /** Lets a close match be created anyway; the reason is stored for audit. */
  override?: ToolReuseOverride
}

/** A change to an existing tool; omitted fields keep their current value. */
export interface UpdateToolInput {
  id: string
  name?: string
  description?: string
  category?: string
  tags?: string[]
  runtime?: ToolRuntime
  entry?: string
  code?: string
  inputs?: ToolManifest['inputs']
  output?: ToolManifest['output']
}

/** A run request with optional JSON input, working directory and timeout. */
export interface RunToolInput {
  id: string
  input?: unknown
  cwd?: string
  timeoutMs?: number
}

export type {
  DecideToolProposalInput,
  ProposeToolInput,
  ToolProposal,
  ToolProposalKind,
  ToolProposalStatus,
  ToolProposalSummary
} from './tool-proposal-types'

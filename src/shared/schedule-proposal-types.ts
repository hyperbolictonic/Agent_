import type { ReportMode, ScheduleRunKind } from './schedule-types'

/** Where an agent's request to create a schedule stands after review. */
export type ScheduleProposalStatus = 'pending' | 'approved' | 'rejected'

/** An agent's request to create a schedule, waiting for a person to approve it. */
export interface ScheduleProposal {
  id: string
  name: string
  /** The agent a run prompts; empty for a tool run, which needs no agent. */
  botID: string
  /** Whether a run prompts an agent or executes a toolbox tool. */
  runKind: ScheduleRunKind
  /** The toolbox tool a tool run executes, or null for an agent proposal. */
  toolID: string | null
  /** The tool version the proposal pins, or null for an agent proposal. */
  toolVersion: number | null
  /** The JSON input a tool run passes, or null when it takes none. */
  toolInput: unknown
  projectID: string | null
  /** The agent prompt; empty for a tool proposal. */
  prompt: string
  cron: string
  reportSessionID: string | null
  reportMode: ReportMode
  sessionRotationDays: number | null
  sessionRetention: number
  /** Why the agent proposes this job; shown to the reviewer and kept for audit. */
  reason: string
  /** The calling session, when the request came through the bridge. */
  sessionID: string | null
  createdAt: number
  status: ScheduleProposalStatus
  decidedAt: number | null
}

/** An agent's request to create a schedule, before the review queue stores it. */
export interface ProposeScheduleInput {
  name: string
  /** Required in agent mode, empty in tool mode. */
  prompt?: string
  cron: string
  /** Why the agent wants this job; required, so a reviewer can judge it. */
  reason: string
  /** Prompt an agent (the default) or run a toolbox tool. */
  runKind?: ScheduleRunKind
  /** The tool a tool proposal runs; required in tool mode. */
  toolID?: string | null
  /** The version to pin; omitted uses the tool's current version. */
  toolVersion?: number | null
  /** The JSON object handed to the tool; tool mode only. */
  toolInput?: unknown
  /** The agent to run; omitted falls back to the asking chat, then the only agent. */
  botID?: string
  projectID?: string | null
  reportSessionID?: string | null
  reportMode?: ReportMode
  sessionRotationDays?: number | null
  sessionRetention?: number
  /** The calling session, when the request came through the bridge. */
  sessionID?: string
}

/** A reviewer's request to move a pending tool proposal onto the current version. */
export interface RepinScheduleProposalInput {
  id: string
  toolVersion: number
}

/** A reviewer's approve or reject decision on one pending schedule proposal. */
export interface DecideScheduleProposalInput {
  id: string
  decision: 'approve' | 'reject'
}

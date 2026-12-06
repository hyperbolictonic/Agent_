import type { ReportMode } from './schedule-types'

/** Where an agent's request to create a schedule stands after review. */
export type ScheduleProposalStatus = 'pending' | 'approved' | 'rejected'

/** An agent's request to create a schedule, waiting for a person to approve it. */
export interface ScheduleProposal {
  id: string
  name: string
  botID: string
  projectID: string | null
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
  prompt: string
  cron: string
  /** Why the agent wants this job; required, so a reviewer can judge it. */
  reason: string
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

/** A reviewer's approve or reject decision on one pending schedule proposal. */
export interface DecideScheduleProposalInput {
  id: string
  decision: 'approve' | 'reject'
}

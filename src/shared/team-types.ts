/** One ordered stage in a team workflow. */
export interface TeamStage {
  id: string
  name: string
  description?: string
}

/** A durable group of agents with a shared home and workflow. */
export interface Team {
  id: string
  name: string
  leaderID: string | null
  memberIDs: string[]
  home: string
  instructions: string
  stages: TeamStage[]
  createdAt: number
  updatedAt: number
}

/** One card on a mission board. */
export interface MissionCard {
  id: string
  title: string
  description: string
  stageID: string
  assigneeID: string | null
  blockedBy: string[]
  report: string
  runSessionID?: string
  createdAt: number
  updatedAt: number
}

/** The lifecycle of a mission. */
export type MissionStatus = 'active' | 'done' | 'archived'

/** A goal with a board; its stages are snapshotted from the team workflow. */
export interface Mission {
  id: string
  teamID: string
  title: string
  goal: string
  workspace: string
  status: MissionStatus
  stages: TeamStage[]
  cards: MissionCard[]
  createdAt: number
  updatedAt: number
}

import type { SessionSummary } from './types'

/** All persisted team and mission data. */
export interface TeamLibrary {
  teams: Team[]
  missions: Mission[]
  rooms: Room[]
}

/** A standing conversation with a team's lead. */
export interface Room {
  id: string
  teamID: string
  name: string
  /** Folder the lead session runs in; the team home stays read-only reference. */
  workspace: string
  /** The lead agent that answers in this room. */
  botID: string
  /** The OpenCode session that holds the transcript. */
  sessionID: string
  createdAt: number
  updatedAt: number
}

/** A new room plus the session that backs it. */
export interface CreatedRoom {
  room: Room
  session: SessionSummary
}

/** The result of starting a card run. */
export interface StartCardResult {
  mission: Mission
  card: MissionCard
  session: SessionSummary
}

/** Where a captured card report came from. */
export type ReportSource = 'file' | 'transcript'

/** A card report captured from a run. */
export interface CapturedReport {
  mission: Mission
  report: string
  source: ReportSource
}

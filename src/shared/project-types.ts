import type { ChatParticipant } from './chat-types'

/** A team attached to a project, snapshotted so a later rename or delete still shows. */
export interface ProjectTeamRef {
  id: string
  name: string
}

/** A user project: a real folder with its own repo, teams, and shared agent pool. */
export interface Project {
  id: string
  name: string
  /** Absolute project root; sessions run here. */
  folder: string
  brief: string
  /** Teams whose agents share this project's pool. Empty means a legacy single roster. */
  teams?: ProjectTeamRef[]
  /**
   * Agents attached to the project itself, with no team. A project may have these,
   * teams, both, or neither; the roster is their union.
   */
  agents?: string[]
  /** Union roster across all teams, with stable handles. */
  participants: ChatParticipant[]
  createdAt: number
  updatedAt: number
}

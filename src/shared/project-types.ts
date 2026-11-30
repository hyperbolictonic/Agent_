import type { ChatParticipant } from './chat-types'

/** A user project: a real folder with its own repo, roster, and brief. */
export interface Project {
  id: string
  name: string
  /** Absolute project root; sessions run here. */
  folder: string
  brief: string
  participants: ChatParticipant[]
  createdAt: number
  updatedAt: number
}

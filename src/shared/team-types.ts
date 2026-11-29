/** One member of a team: an app agent or an OpenCode agent. */
export interface TeamMember {
  kind: 'agent' | 'opencode'
  /** Bot id for app agents, agent id for OpenCode agents. */
  id: string
  name: string
}

/** A named roster plus the brief that tells a chat what the team is for. */
export interface Team {
  id: string
  name: string
  brief: string
  members: TeamMember[]
  createdAt: number
  updatedAt: number
}

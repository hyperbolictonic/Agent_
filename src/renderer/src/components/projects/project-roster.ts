import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'

/** The roster line for a project: agents, teams, both, or nothing when it has none. */
export function rosterSummary(project: Project): string {
  const agents = project.agents?.length ?? 0
  const teams = project.teams?.length ?? 0
  const parts: string[] = []

  if (agents > 0) {
    parts.push(
      label(agents === 1 ? 'projects.roster.agentsOne' : 'projects.roster.agents', {
        count: agents
      })
    )
  }
  if (teams > 0) {
    parts.push(
      label(teams === 1 ? 'projects.roster.teamsOne' : 'projects.roster.teams', {
        count: teams
      })
    )
  }

  return parts.join(' · ')
}

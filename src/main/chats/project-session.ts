import type { CreateChatParticipant } from '../../shared/chat-contracts'
import type { Project } from '../../shared/project-types'
import type { Settings } from '../../shared/settings'
import type { Team } from '../../shared/team-types'
import type { Bot } from '../../shared/types'
import type { RoleRegistry } from '../roles/registry'
import type { TeamRegistry } from '../teams/registry'
import { resolveParticipants } from './participants'
import type { ResolvedParticipant } from './registry'

/** All teams attached to a project, skipping ones that no longer exist. */
export async function projectTeams(project: Project, teams?: TeamRegistry): Promise<Team[]> {
  if (!project.teams?.length || !teams) return []
  const all = await teams.list()
  return project.teams
    .map((ref) => all.find((team) => team.id === ref.id))
    .filter((team): team is Team => Boolean(team))
}

/** Resolve the shared agent pool; legacy projects use their single roster. */
export async function resolveProjectPool(input: {
  project: Project
  bots: Bot[]
  settings: Settings
  roles: RoleRegistry
  teams?: TeamRegistry
}): Promise<{ teams: Team[]; resolved: ResolvedParticipant[] }> {
  const assembled = await projectTeams(input.project, input.teams)
  // A deleted agent should leave the pool, not fail every session in the project.
  const standalone = (input.project.agents ?? []).filter((id) =>
    input.bots.some((bot) => bot.id === id)
  )
  if (assembled.length === 0 && standalone.length === 0) {
    return {
      teams: assembled,
      resolved: await resolveParticipants(
        input.project.participants,
        input.settings,
        input.bots,
        input.roles,
        input.project.participants
      )
    }
  }
  const entries = new Map<string, CreateChatParticipant>()
  // An agent can belong to the project without a team, so it joins the pool first.
  for (const botID of standalone) {
    entries.set(`agent:${botID}`, { kind: 'agent', id: botID, name: botID })
  }
  for (const team of assembled) {
    for (const member of team.members) {
      entries.set(`${member.kind}:${member.id}`, {
        kind: member.kind,
        id: member.id,
        name: member.name
      })
    }
  }
  return {
    teams: assembled,
    resolved: await resolveParticipants(
      [...entries.values()],
      input.settings,
      input.bots,
      input.roles,
      input.project.participants
    )
  }
}

/** Limit the project pool to the members of one team. */
export function teamParticipants(
  team: Team,
  resolved: ResolvedParticipant[]
): ResolvedParticipant[] {
  const keys = new Set(team.members.map((member) => `${member.kind}:${member.id}`))
  return resolved.filter((item) => keys.has(`${item.participant.kind}:${item.participant.id}`))
}

/** Pick the requested team, or fail when none was chosen. */
export function requireTeam(teams: Team[], id?: string): Team {
  if (!id) throw new Error('Choose a project team for this session')
  const team = teams.find((item) => item.id === id)
  if (!team) throw new Error('Project team not found')
  return team
}

import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { CreateTeamInput, UpdateTeamInput } from '../../shared/team-contracts'
import type { Team, TeamLibrary, TeamStage } from '../../shared/team-types'
import type { TeamStore } from './store'

const DEFAULT_STAGES: TeamStage[] = [
  { id: 'brief', name: 'Brief' },
  { id: 'in-progress', name: 'In progress' },
  { id: 'review', name: 'Review' },
  { id: 'done', name: 'Done' }
]

function normalizeStages(stages?: TeamStage[]): TeamStage[] {
  const source = stages && stages.length > 0 ? stages : DEFAULT_STAGES
  const seen = new Set<string>()
  return source.map((stage) => {
    const id = stage.id && !seen.has(stage.id) ? stage.id : randomUUID()
    seen.add(id)
    return {
      id,
      name: stage.name.trim() || 'Untitled stage',
      ...(stage.description?.trim() ? { description: stage.description.trim() } : {})
    }
  })
}

function normalizeMembers(leaderID: string | null, memberIDs: string[] = []): string[] {
  const members = new Set(memberIDs)
  if (leaderID) members.add(leaderID)
  return [...members]
}

/** Store teams, their homes, memberships, and workflow templates. */
export class TeamRegistry {
  constructor(private readonly store: TeamStore) {}

  async list(): Promise<TeamLibrary> {
    return this.store.read()
  }

  async getTeam(id: string): Promise<Team> {
    const team = (await this.store.read()).teams.find((item) => item.id === id)
    if (!team) throw new Error('Team not found')
    return team
  }

  async createTeam(input: CreateTeamInput): Promise<Team> {
    const library = await this.store.read()
    const id = randomUUID()
    const leaderID = input.leaderID ?? null
    const team: Team = {
      id,
      name: input.name.trim(),
      leaderID,
      memberIDs: normalizeMembers(leaderID, input.memberIDs),
      home: join(this.store.root, id, 'home'),
      instructions: input.instructions ?? '',
      stages: normalizeStages(input.stages),
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    await mkdir(team.home, { recursive: true })
    await this.store.write({ ...library, teams: [...library.teams, team] })
    return team
  }

  async updateTeam(input: UpdateTeamInput): Promise<Team> {
    const library = await this.store.read()
    const index = library.teams.findIndex((team) => team.id === input.id)
    if (index === -1) throw new Error('Team not found')

    const current = library.teams[index]
    const leaderID = input.leaderID === undefined ? current.leaderID : input.leaderID
    const memberIDs = normalizeMembers(
      leaderID,
      input.memberIDs === undefined ? current.memberIDs : input.memberIDs
    )
    const next: Team = {
      ...current,
      name: input.name?.trim() ?? current.name,
      leaderID,
      memberIDs,
      instructions: input.instructions ?? current.instructions,
      stages: input.stages ? normalizeStages(input.stages) : current.stages,
      updatedAt: Date.now()
    }

    const teams = [...library.teams]
    teams[index] = next
    await this.store.write({ ...library, teams })
    return next
  }

  async removeTeam(id: string): Promise<TeamLibrary> {
    const library = await this.store.read()
    const next: TeamLibrary = {
      teams: library.teams.filter((team) => team.id !== id),
      missions: library.missions.filter((mission) => mission.teamID !== id),
      rooms: library.rooms.filter((room) => room.teamID !== id)
    }
    await this.store.write(next)
    return next
  }
}

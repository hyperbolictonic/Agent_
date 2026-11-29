import { randomUUID } from 'node:crypto'
import type { CreateTeamInput } from '../../shared/team-contracts'
import type { Team, TeamMember } from '../../shared/team-types'
import { JsonStore } from '../storage/json-store'

/** A partial update to a team. */
export interface TeamPatch {
  name?: string
  brief?: string
  members?: TeamMember[]
}

/** Store reusable teams: a named roster plus the brief it works from. */
export class TeamRegistry {
  private readonly store: JsonStore<Team[]>

  constructor(file: string) {
    this.store = new JsonStore(file, () => [])
  }

  async list(): Promise<Team[]> {
    return this.store.read()
  }

  async get(id: string): Promise<Team | undefined> {
    return (await this.list()).find((team) => team.id === id)
  }

  async create(input: CreateTeamInput): Promise<Team> {
    const teams = await this.list()
    const now = Date.now()
    const team: Team = {
      id: randomUUID(),
      name: input.name.trim(),
      brief: input.brief?.trim() ?? '',
      members: input.members ?? [],
      createdAt: now,
      updatedAt: now
    }
    await this.store.write([...teams, team])
    return team
  }

  async update(id: string, patch: TeamPatch): Promise<Team> {
    const teams = await this.list()
    const index = teams.findIndex((team) => team.id === id)
    if (index === -1) throw new Error('Team not found')

    const next: Team = { ...teams[index], updatedAt: Date.now() }
    if (patch.name !== undefined) next.name = patch.name.trim()
    if (patch.brief !== undefined) next.brief = patch.brief.trim()
    if (patch.members !== undefined) next.members = patch.members

    const updated = [...teams]
    updated[index] = next
    await this.store.write(updated)
    return next
  }

  async remove(id: string): Promise<Team[]> {
    const teams = await this.list()
    const next = teams.filter((team) => team.id !== id)
    await this.store.write(next)
    return next
  }
}

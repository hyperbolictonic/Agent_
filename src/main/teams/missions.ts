import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { CreateMissionInput, UpdateMissionInput } from '../../shared/team-contracts'
import type { Mission, TeamLibrary } from '../../shared/team-types'
import { findMission, replaceMission } from './library'
import type { TeamStore } from './store'

/** Store missions and their stage snapshots. Cards live in CardRegistry. */
export class MissionRegistry {
  constructor(private readonly store: TeamStore) {}

  async getMission(id: string): Promise<Mission> {
    return findMission(await this.store.read(), id)
  }

  async createMission(input: CreateMissionInput): Promise<Mission> {
    const library = await this.store.read()
    const team = library.teams.find((item) => item.id === input.teamID)
    if (!team) throw new Error('Team not found')

    const id = randomUUID()
    const workspace = join(this.store.root, team.id, 'missions', id, 'workspace')
    await mkdir(workspace, { recursive: true })

    const mission: Mission = {
      id,
      teamID: team.id,
      title: input.title.trim(),
      goal: input.goal?.trim() ?? '',
      workspace,
      status: 'active',
      stages: team.stages.map((stage) => ({ ...stage })),
      cards: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    await this.store.write({ ...library, missions: [...library.missions, mission] })
    return mission
  }

  async updateMission(input: UpdateMissionInput): Promise<Mission> {
    const library = await this.store.read()
    const current = findMission(library, input.id)
    const next: Mission = {
      ...current,
      title: input.title?.trim() ?? current.title,
      goal: input.goal ?? current.goal,
      status: input.status ?? current.status,
      updatedAt: Date.now()
    }
    await this.store.write(replaceMission(library, next))
    return next
  }

  async removeMission(id: string): Promise<TeamLibrary> {
    const library = await this.store.read()
    const next: TeamLibrary = {
      ...library,
      missions: library.missions.filter((mission) => mission.id !== id)
    }
    await this.store.write(next)
    return next
  }
}

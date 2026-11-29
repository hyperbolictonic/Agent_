import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  CreateCardInput,
  CreateMissionInput,
  UpdateCardInput,
  UpdateMissionInput
} from '../../shared/team-contracts'
import type { Mission, MissionCard, TeamLibrary } from '../../shared/team-types'
import { createsDependencyCycle } from '../../shared/team-workflow'
import type { TeamStore } from './store'

function findMission(library: TeamLibrary, id: string): Mission {
  const mission = library.missions.find((item) => item.id === id)
  if (!mission) throw new Error('Mission not found')
  return mission
}

function replaceMission(library: TeamLibrary, mission: Mission): TeamLibrary {
  return {
    ...library,
    missions: library.missions.map((item) => (item.id === mission.id ? mission : item))
  }
}

/** Store missions, their stage snapshots, and their cards. */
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

  async createCard(input: CreateCardInput): Promise<Mission> {
    const library = await this.store.read()
    const mission = findMission(library, input.missionID)
    if (!mission.stages.some((stage) => stage.id === input.stageID)) {
      throw new Error('Stage not found')
    }

    const cardID = randomUUID()
    const blockedBy = this.normalizeDependencies(mission.cards, cardID, input.blockedBy)
    const card: MissionCard = {
      id: cardID,
      title: input.title.trim(),
      description: input.description ?? '',
      stageID: input.stageID,
      assigneeID: input.assigneeID ?? null,
      blockedBy,
      report: '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    const next: Mission = { ...mission, cards: [...mission.cards, card], updatedAt: Date.now() }
    await this.store.write(replaceMission(library, next))
    return next
  }

  async updateCard(input: UpdateCardInput): Promise<Mission> {
    const library = await this.store.read()
    const mission = findMission(library, input.missionID)
    const cardIndex = mission.cards.findIndex((card) => card.id === input.cardID)
    if (cardIndex === -1) throw new Error('Card not found')
    if (input.stageID && !mission.stages.some((stage) => stage.id === input.stageID)) {
      throw new Error('Stage not found')
    }

    const current = mission.cards[cardIndex]
    const blockedBy =
      input.blockedBy === undefined
        ? current.blockedBy
        : this.normalizeDependencies(mission.cards, current.id, input.blockedBy)
    const card: MissionCard = {
      ...current,
      title: input.title?.trim() ?? current.title,
      description: input.description ?? current.description,
      stageID: input.stageID ?? current.stageID,
      assigneeID: input.assigneeID === undefined ? current.assigneeID : input.assigneeID,
      blockedBy,
      report: input.report ?? current.report,
      updatedAt: Date.now()
    }
    const cards = [...mission.cards]
    cards[cardIndex] = card
    const next: Mission = { ...mission, cards, updatedAt: Date.now() }
    await this.store.write(replaceMission(library, next))
    return next
  }

  async removeCard(missionID: string, cardID: string): Promise<Mission> {
    const library = await this.store.read()
    const mission = findMission(library, missionID)
    const cards = mission.cards
      .filter((card) => card.id !== cardID)
      .map((card) => ({ ...card, blockedBy: card.blockedBy.filter((id) => id !== cardID) }))
    const next: Mission = { ...mission, cards, updatedAt: Date.now() }
    await this.store.write(replaceMission(library, next))
    return next
  }

  async setCardRun(missionID: string, cardID: string, sessionID: string): Promise<Mission> {
    const library = await this.store.read()
    const mission = findMission(library, missionID)
    const cardIndex = mission.cards.findIndex((card) => card.id === cardID)
    if (cardIndex === -1) throw new Error('Card not found')

    const cards = [...mission.cards]
    cards[cardIndex] = { ...cards[cardIndex], runSessionID: sessionID, updatedAt: Date.now() }
    const next: Mission = { ...mission, cards, updatedAt: Date.now() }
    await this.store.write(replaceMission(library, next))
    return next
  }

  private normalizeDependencies(
    cards: MissionCard[],
    cardID: string,
    blockedBy: string[] = []
  ): string[] {
    const ids = [...new Set(blockedBy)].filter((id) => id !== cardID)
    for (const id of ids) {
      if (!cards.some((card) => card.id === id)) throw new Error('Dependency not found')
    }
    if (createsDependencyCycle(cards, cardID, ids)) throw new Error('Dependency cycle')
    return ids
  }
}

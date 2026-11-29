import { randomUUID } from 'node:crypto'
import type { CreateCardInput, UpdateCardInput } from '../../shared/team-contracts'
import type { Mission, MissionCard, TeamLibrary } from '../../shared/team-types'
import { resolveDependencies } from '../../shared/team-workflow'
import { findCard, findMission, replaceMission } from './library'
import type { TeamStore } from './store'

/** Store mission cards: their stages, dependencies, reports, and runs. */
export class CardRegistry {
  constructor(private readonly store: TeamStore) {}

  async createCard(input: CreateCardInput): Promise<Mission> {
    const library = await this.store.read()
    const mission = findMission(library, input.missionID)
    if (!mission.stages.some((stage) => stage.id === input.stageID)) {
      throw new Error('Stage not found')
    }

    const cardID = randomUUID()
    const blockedBy = resolveDependencies(mission.cards, cardID, input.blockedBy)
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
    const current = findCard(mission, input.cardID)
    if (input.stageID && !mission.stages.some((stage) => stage.id === input.stageID)) {
      throw new Error('Stage not found')
    }

    const blockedBy =
      input.blockedBy === undefined
        ? current.blockedBy
        : resolveDependencies(mission.cards, current.id, input.blockedBy)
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
    return this.writeCard(library, mission, card)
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
    return this.patchCard(missionID, cardID, { runSessionID: sessionID })
  }

  async setCardReport(missionID: string, cardID: string, report: string): Promise<Mission> {
    return this.patchCard(missionID, cardID, { report })
  }

  /** The mission card whose run is this session, if any. */
  async findCardByRun(sessionID: string): Promise<{ mission: Mission; card: MissionCard } | null> {
    const library = await this.store.read()
    for (const mission of library.missions) {
      const card = mission.cards.find((item) => item.runSessionID === sessionID)
      if (card) return { mission, card }
    }
    return null
  }

  private async patchCard(
    missionID: string,
    cardID: string,
    patch: Partial<MissionCard>
  ): Promise<Mission> {
    const library = await this.store.read()
    const mission = findMission(library, missionID)
    const current = findCard(mission, cardID)
    return this.writeCard(library, mission, { ...current, ...patch, updatedAt: Date.now() })
  }

  private async writeCard(
    library: TeamLibrary,
    mission: Mission,
    card: MissionCard
  ): Promise<Mission> {
    const cards = mission.cards.map((item) => (item.id === card.id ? card : item))
    const next: Mission = { ...mission, cards, updatedAt: Date.now() }
    await this.store.write(replaceMission(library, next))
    return next
  }
}

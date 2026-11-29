import type { Mission, MissionCard, TeamStage } from './team-types'

/** The last stage of a workflow is its Done column. */
export function doneStageID(stages: TeamStage[]): string | null {
  return stages.length > 0 ? stages[stages.length - 1].id : null
}

/** A card is done when it sits in the last stage. */
export function isCardDone(card: MissionCard, stages: TeamStage[]): boolean {
  return card.stageID === doneStageID(stages)
}

/** A card is blocked while any dependency is still outside the Done stage. */
export function isCardBlocked(card: MissionCard, mission: Mission): boolean {
  if (isCardDone(card, mission.stages)) return false
  return card.blockedBy.some((id) => {
    const dependency = mission.cards.find((item) => item.id === id)
    return dependency ? !isCardDone(dependency, mission.stages) : false
  })
}

/** Group cards by their stage, keeping the workflow order. */
export function cardsByStage(cards: MissionCard[], stages: TeamStage[]): MissionCard[][] {
  return stages.map((stage) => cards.filter((card) => card.stageID === stage.id))
}

/** True when adding these dependencies would make the card part of a cycle. */
export function createsDependencyCycle(
  cards: MissionCard[],
  cardID: string,
  blockedBy: string[]
): boolean {
  const seen = new Set<string>()
  const stack = [...blockedBy]

  while (stack.length > 0) {
    const id = stack.pop()
    if (!id) continue
    if (id === cardID) return true
    if (seen.has(id)) continue
    seen.add(id)
    const dependency = cards.find((card) => card.id === id)
    if (dependency) stack.push(...dependency.blockedBy)
  }

  return false
}

/**
 * Clean a proposed dependency list: unique, never self-referencing, existing,
 * and never cyclic. Throws with a human-readable reason when it is invalid.
 */
export function resolveDependencies(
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

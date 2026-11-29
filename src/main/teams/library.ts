import type { Mission, MissionCard, TeamLibrary } from '../../shared/team-types'

/** Find one mission in the library, or fail loudly. */
export function findMission(library: TeamLibrary, id: string): Mission {
  const mission = library.missions.find((item) => item.id === id)
  if (!mission) throw new Error('Mission not found')
  return mission
}

/** Swap one mission in the library, keeping the rest in order. */
export function replaceMission(library: TeamLibrary, mission: Mission): TeamLibrary {
  return {
    ...library,
    missions: library.missions.map((item) => (item.id === mission.id ? mission : item))
  }
}

/** Find one card on a mission, or fail loudly. */
export function findCard(mission: Mission, cardID: string): MissionCard {
  const card = mission.cards.find((item) => item.id === cardID)
  if (!card) throw new Error('Card not found')
  return card
}

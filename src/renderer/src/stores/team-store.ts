import { create } from 'zustand'
import type { CreateRoomInput, UpdateRoomInput } from '../../../shared/room-contracts'
import type {
  CreateCardInput,
  CreateMissionInput,
  CreateTeamInput,
  UpdateCardInput,
  UpdateMissionInput,
  UpdateTeamInput
} from '../../../shared/team-contracts'
import type {
  CapturedReport,
  CreatedRoom,
  Mission,
  Room,
  StartCardResult,
  Team
} from '../../../shared/team-types'
import { messageOf, settle } from './store-utils'

interface TeamState {
  teams: Team[]
  missions: Mission[]
  rooms: Room[]
  selectedTeamID: string | null
  selectedMissionID: string | null
  selectedRoomID: string | null
  error: string | null

  load(): Promise<void>
  selectTeam(id: string): void
  selectMission(id: string | null): void
  selectRoom(id: string | null): void
  createTeam(input: CreateTeamInput): Promise<Team | undefined>
  updateTeam(input: UpdateTeamInput): Promise<Team | undefined>
  removeTeam(id: string): Promise<void>
  createMission(input: CreateMissionInput): Promise<Mission | undefined>
  updateMission(input: UpdateMissionInput): Promise<Mission | undefined>
  removeMission(id: string): Promise<void>
  createCard(input: CreateCardInput): Promise<Mission | undefined>
  updateCard(input: UpdateCardInput): Promise<Mission | undefined>
  removeCard(input: { missionID: string; cardID: string }): Promise<Mission | undefined>
  startCard(input: { missionID: string; cardID: string }): Promise<StartCardResult | undefined>
  captureReport(input: { missionID: string; cardID: string }): Promise<CapturedReport | undefined>
  createRoom(input: CreateRoomInput): Promise<CreatedRoom | undefined>
  renameRoom(input: UpdateRoomInput): Promise<Room | undefined>
  removeRoom(id: string): Promise<void>
  clearError(): void
}

function replaceMission(missions: Mission[], mission: Mission): Mission[] {
  return missions.map((item) => (item.id === mission.id ? mission : item))
}

/** Fold a returned mission back into the mission list. */
function withMission(mission: Mission, state: TeamState): Partial<TeamState> {
  return { missions: replaceMission(state.missions, mission) }
}

/** Durable teams, missions, and mission cards. */
export const useTeamStore = create<TeamState>()((set) => ({
  teams: [],
  missions: [],
  rooms: [],
  selectedTeamID: null,
  selectedMissionID: null,
  selectedRoomID: null,
  error: null,

  async load() {
    try {
      const library = await window.api.listTeams()
      set((state) => ({
        teams: library.teams,
        missions: library.missions,
        rooms: library.rooms,
        selectedTeamID:
          state.selectedTeamID && library.teams.some((team) => team.id === state.selectedTeamID)
            ? state.selectedTeamID
            : (library.teams[0]?.id ?? null),
        selectedMissionID:
          state.selectedMissionID &&
          library.missions.some((mission) => mission.id === state.selectedMissionID)
            ? state.selectedMissionID
            : null,
        selectedRoomID:
          state.selectedRoomID && library.rooms.some((room) => room.id === state.selectedRoomID)
            ? state.selectedRoomID
            : null,
        error: null
      }))
    } catch (error) {
      set(() => ({ error: messageOf(error) }))
    }
  },

  selectTeam(id) {
    set(() => ({ selectedTeamID: id, selectedMissionID: null, selectedRoomID: null }))
  },

  selectMission(id) {
    set(() => ({ selectedMissionID: id, selectedRoomID: null }))
  },

  selectRoom(id) {
    set(() => ({ selectedRoomID: id, selectedMissionID: null }))
  },

  async createTeam(input) {
    return settle(
      set,
      () => window.api.createTeam(input),
      (team, state) => ({
        teams: [...state.teams, team],
        selectedTeamID: team.id,
        selectedMissionID: null,
        selectedRoomID: null
      })
    )
  },

  async updateTeam(input) {
    return settle(
      set,
      () => window.api.updateTeam(input),
      (team, state) => ({
        teams: state.teams.map((item) => (item.id === team.id ? team : item))
      })
    )
  },

  async removeTeam(id) {
    await settle(
      set,
      () => window.api.removeTeam(id),
      (library, state) => ({
        teams: library.teams,
        missions: library.missions,
        rooms: library.rooms,
        selectedTeamID:
          state.selectedTeamID === id ? (library.teams[0]?.id ?? null) : state.selectedTeamID,
        selectedMissionID: null,
        selectedRoomID: null
      })
    )
  },

  async createMission(input) {
    return settle(
      set,
      () => window.api.createMission(input),
      (mission, state) => ({
        missions: [...state.missions, mission],
        selectedMissionID: mission.id
      })
    )
  },

  async updateMission(input) {
    return settle(set, () => window.api.updateMission(input), withMission)
  },

  async removeMission(id) {
    await settle(
      set,
      () => window.api.removeMission(id),
      (library, state) => ({
        missions: library.missions,
        selectedMissionID: state.selectedMissionID === id ? null : state.selectedMissionID
      })
    )
  },

  async createCard(input) {
    return settle(set, () => window.api.createCard(input), withMission)
  },

  async updateCard(input) {
    return settle(set, () => window.api.updateCard(input), withMission)
  },

  async removeCard(input) {
    return settle(set, () => window.api.removeCard(input), withMission)
  },

  async startCard(input) {
    return settle(
      set,
      () => window.api.startCard(input),
      (result, state) => withMission(result.mission, state)
    )
  },

  async captureReport(input) {
    return settle(
      set,
      () => window.api.captureReport(input),
      (result, state) => withMission(result.mission, state)
    )
  },

  async createRoom(input) {
    return settle(
      set,
      () => window.api.createRoom(input),
      (created, state) => ({
        rooms: [...state.rooms, created.room],
        selectedRoomID: created.room.id,
        selectedMissionID: null
      })
    )
  },

  async renameRoom(input) {
    return settle(
      set,
      () => window.api.updateRoom(input),
      (room, state) => ({
        rooms: state.rooms.map((item) => (item.id === room.id ? room : item))
      })
    )
  },

  async removeRoom(id) {
    await settle(
      set,
      () => window.api.removeRoom(id),
      (library, state) => ({
        rooms: library.rooms,
        selectedRoomID: state.selectedRoomID === id ? null : state.selectedRoomID
      })
    )
  },

  clearError() {
    set(() => ({ error: null }))
  }
}))

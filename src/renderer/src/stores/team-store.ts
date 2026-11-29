import { create } from 'zustand'
import type { CreateTeamInput, UpdateTeamInput } from '../../../shared/team-contracts'
import type { Team } from '../../../shared/team-types'
import { messageOf, settle } from './store-utils'

interface TeamState {
  teams: Team[]
  error: string | null

  load(): Promise<void>
  create(input: CreateTeamInput): Promise<Team | undefined>
  update(input: UpdateTeamInput): Promise<Team | undefined>
  remove(id: string): Promise<void>
  clearError(): void
}

/** Reusable teams: a named roster plus the brief it works from. */
export const useTeamStore = create<TeamState>()((set) => ({
  teams: [],
  error: null,

  async load() {
    try {
      const teams = await window.api.listTeams()
      set({ teams, error: null })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async create(input) {
    return settle(
      set,
      () => window.api.createTeam(input),
      (team, state) => ({
        teams: [...state.teams, team]
      })
    )
  },

  async update(input) {
    return settle(
      set,
      () => window.api.updateTeam(input),
      (team, state) => ({
        teams: state.teams.map((item) => (item.id === team.id ? team : item))
      })
    )
  },

  async remove(id) {
    await settle(
      set,
      () => window.api.removeTeam(id),
      (teams) => ({ teams })
    )
  },

  clearError() {
    set({ error: null })
  }
}))

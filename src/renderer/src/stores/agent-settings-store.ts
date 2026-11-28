import { create } from 'zustand'
import type { CreateRoleInput, UpdateRoleInput } from '../../../shared/role-contracts'
import type { AgentRole } from '../../../shared/types'
import { messageOf } from './store-utils'

interface AgentSettingsState {
  roles: AgentRole[]
  disabledAvatarPacks: string[]
  defaultAvatarPack: string | null
  defaultAvatarBackground: string | null
  error: string | null

  load(): Promise<void>
  loadRoles(): Promise<void>
  loadAvatarPacks(): Promise<void>
  createRole(input: CreateRoleInput): Promise<AgentRole | undefined>
  updateRole(input: UpdateRoleInput): Promise<AgentRole | undefined>
  removeRole(id: string): Promise<void>
  setAvatarPackEnabled(id: string, enabled: boolean): Promise<void>
  setDefaultAvatarPack(id: string): Promise<void>
  setDefaultAvatarBackground(color: string | null): Promise<void>
  clearError(): void
}

/** Role library and avatar-pack settings. */
export const useAgentSettingsStore = create<AgentSettingsState>()((set, get) => ({
  roles: [],
  disabledAvatarPacks: [],
  defaultAvatarPack: null,
  defaultAvatarBackground: null,
  error: null,

  async load() {
    await Promise.allSettled([get().loadRoles(), get().loadAvatarPacks()])
  },

  async loadRoles() {
    try {
      set({ roles: await window.api.listRoles(), error: null })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async loadAvatarPacks() {
    try {
      const settings = await window.api.getSettings()
      set({
        disabledAvatarPacks: settings.disabledAvatarPacks,
        defaultAvatarPack: settings.defaultAvatarPack ?? null,
        defaultAvatarBackground: settings.defaultAvatarBackground ?? null,
        error: null
      })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async createRole(input) {
    try {
      const role = await window.api.createRole(input)
      set((state) => ({ roles: [...state.roles, role], error: null }))
      return role
    } catch (error) {
      set({ error: messageOf(error) })
      return undefined
    }
  },

  async updateRole(input) {
    try {
      const role = await window.api.updateRole(input)
      set((state) => ({
        roles: state.roles.map((item) => (item.id === role.id ? role : item)),
        error: null
      }))
      return role
    } catch (error) {
      set({ error: messageOf(error) })
      return undefined
    }
  },

  async removeRole(id) {
    try {
      set({ roles: await window.api.removeRole(id), error: null })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async setAvatarPackEnabled(id, enabled) {
    try {
      const settings = await window.api.setAvatarPack({ id, enabled })
      set({
        disabledAvatarPacks: settings.disabledAvatarPacks,
        defaultAvatarPack: settings.defaultAvatarPack ?? null,
        defaultAvatarBackground: settings.defaultAvatarBackground ?? null,
        error: null
      })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async setDefaultAvatarPack(id) {
    try {
      const settings = await window.api.setDefaultAvatarPack({ id })
      set({ defaultAvatarPack: settings.defaultAvatarPack ?? null, error: null })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async setDefaultAvatarBackground(color) {
    try {
      const settings = await window.api.setDefaultAvatarBackground({ color })
      set({
        defaultAvatarBackground: settings.defaultAvatarBackground ?? null,
        error: null
      })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  clearError() {
    set({ error: null })
  }
}))

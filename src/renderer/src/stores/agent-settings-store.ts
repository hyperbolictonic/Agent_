import { create } from 'zustand'
import type { CreateRoleInput, UpdateRoleInput } from '../../../shared/role-contracts'
import type { Settings, SetAgentDefaultsInput } from '../../../shared/settings'
import type { AgentRole, ModelRef } from '../../../shared/types'
import { settle } from './store-utils'

interface AgentSettingsState {
  roles: AgentRole[]
  disabledAvatarPacks: string[]
  defaultAvatarPack: string | null
  defaultAvatarBackground: string | null
  defaultFreeModel?: ModelRef
  defaultPaidModel?: ModelRef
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
  setAgentDefaults(input: SetAgentDefaultsInput): Promise<void>
  clearError(): void
}

/** The agent-related fields every settings response carries. */
function settingsFields(settings: Settings): Partial<AgentSettingsState> {
  return {
    disabledAvatarPacks: settings.disabledAvatarPacks,
    defaultAvatarPack: settings.defaultAvatarPack ?? null,
    defaultAvatarBackground: settings.defaultAvatarBackground ?? null,
    defaultFreeModel: settings.defaultFreeModel,
    defaultPaidModel: settings.defaultPaidModel
  }
}

/** Role library, avatar packs, and the global model defaults. */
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
    await settle(
      set,
      () => window.api.listRoles(),
      (roles) => ({ roles })
    )
  },

  async loadAvatarPacks() {
    await settle(
      set,
      () => window.api.getSettings(),
      (settings) => settingsFields(settings)
    )
  },

  async createRole(input) {
    return settle(
      set,
      () => window.api.createRole(input),
      (role, state) => ({
        roles: [...state.roles, role]
      })
    )
  },

  async updateRole(input) {
    return settle(
      set,
      () => window.api.updateRole(input),
      (role, state) => ({
        roles: state.roles.map((item) => (item.id === role.id ? role : item))
      })
    )
  },

  async removeRole(id) {
    await settle(
      set,
      () => window.api.removeRole(id),
      (roles) => ({ roles })
    )
  },

  async setAvatarPackEnabled(id, enabled) {
    await settle(
      set,
      () => window.api.setAvatarPack({ id, enabled }),
      (settings) => settingsFields(settings)
    )
  },

  async setDefaultAvatarPack(id) {
    await settle(
      set,
      () => window.api.setDefaultAvatarPack({ id }),
      (settings) => settingsFields(settings)
    )
  },

  async setDefaultAvatarBackground(color) {
    await settle(
      set,
      () => window.api.setDefaultAvatarBackground({ color }),
      (settings) => settingsFields(settings)
    )
  },

  async setAgentDefaults(input) {
    await settle(
      set,
      () => window.api.setAgentDefaults(input),
      (settings) => settingsFields(settings)
    )
  },

  clearError() {
    set(() => ({ error: null }))
  }
}))

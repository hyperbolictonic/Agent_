import packs from '../assets/agent-icons/packs.json'
import type { AgentIconRef } from '../../../shared/types'

/** One bundled icon style and the role assets it contains. */
export interface AgentIconPack {
  id: string
  name: string
  defaultColor: string
  roles: Record<string, string>
}

/** Background swatches offered by the avatar picker. */
export const AGENT_BACKGROUND_COLORS = [
  '#f97316',
  '#fbbf24',
  '#a3e635',
  '#34d399',
  '#22d3ee',
  '#60a5fa',
  '#818cf8',
  '#c084fc',
  '#f472b6',
  '#fb7185',
  '#2dd4bf',
  '#e7e5e4'
]

/** Every bundled style with its role-to-URL map, in menu order. */
export const AGENT_ICON_PACKS: AgentIconPack[] = packs.map((pack) => ({
  id: pack.id,
  name: pack.name,
  defaultColor: pack.defaultColor,
  roles: Object.fromEntries(pack.roles.map((role) => [role, `agent-icons/${pack.id}/${role}.webp`]))
}))

/** Resolve an agent's icon to a bundled asset URL. */
export function agentIconFor(avatar?: AgentIconRef): string | undefined {
  if (!avatar) return undefined
  return AGENT_ICON_PACKS.find((pack) => pack.id === avatar.pack)?.roles[avatar.role]
}

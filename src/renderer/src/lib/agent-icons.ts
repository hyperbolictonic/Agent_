import packs from '../assets/agent-icons/packs.json'
import type { AgentIconRef } from '../../../shared/types'

/** One bundled icon style and the role assets it contains. */
export interface AgentIconPack {
  id: string
  name: string
  defaultColor: string
  roles: Record<string, string>
}

/** The canonical role slugs, in display order. */
export const AGENT_ROLES = [
  'researcher',
  'coder',
  'writer',
  'designer',
  'data-analyst',
  'customer-support',
  'translator',
  'teacher',
  'personal-assistant',
  'marketer',
  'legal-advisor',
  'health-coach',
  'finance',
  'chef',
  'travel-planner',
  'detective',
  'musician',
  'artist',
  'engineer',
  'scientist',
  'editor',
  'security-guard',
  'librarian',
  'fitness-coach',
  'photographer',
  'frontend-dev',
  'backend-dev',
  'devops',
  'sysadmin',
  'network-engineer',
  'database-admin',
  'cybersecurity',
  'qa-tester',
  'cloud-architect',
  'ai-ml-engineer'
] as const

/** A role slug from the bundled icon set. */
export type AgentRole = (typeof AGENT_ROLES)[number]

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

const ROLE_NAMES: Record<string, string> = {
  researcher: 'Researcher',
  coder: 'Coder',
  writer: 'Writer',
  designer: 'Designer',
  'data-analyst': 'Data analyst',
  'customer-support': 'Customer support',
  translator: 'Translator',
  teacher: 'Teacher',
  'personal-assistant': 'Personal assistant',
  marketer: 'Marketer',
  'legal-advisor': 'Legal advisor',
  'health-coach': 'Health coach',
  finance: 'Finance',
  chef: 'Chef',
  'travel-planner': 'Travel planner',
  detective: 'Detective',
  musician: 'Musician',
  artist: 'Artist',
  engineer: 'Engineer',
  scientist: 'Scientist',
  editor: 'Editor',
  'security-guard': 'Security guard',
  librarian: 'Librarian',
  'fitness-coach': 'Fitness coach',
  photographer: 'Photographer',
  'frontend-dev': 'Frontend developer',
  'backend-dev': 'Backend developer',
  devops: 'DevOps engineer',
  sysadmin: 'System administrator',
  'network-engineer': 'Network engineer',
  'database-admin': 'Database administrator',
  cybersecurity: 'Cybersecurity analyst',
  'qa-tester': 'QA tester',
  'cloud-architect': 'Cloud architect',
  'ai-ml-engineer': 'AI/ML engineer'
}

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

/** Human-readable name for a role slug. */
export function roleName(role: string): string {
  return ROLE_NAMES[role] ?? role.replace(/-/g, ' ')
}

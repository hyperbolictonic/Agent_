import type { AgentRole, ToolPermission } from './types'

/** A capability that a role can expose to its agents by default. */
export interface RoleTool {
  id: string
  name: string
  description: string
  defaultPermission: ToolPermission
}

/** The tool capabilities a role can set defaults for. */
export const ROLE_TOOLS: RoleTool[] = [
  {
    id: 'read',
    name: 'Read files',
    description: 'Read files and list folders in the workspace.',
    defaultPermission: 'allow'
  },
  {
    id: 'edit',
    name: 'Edit files',
    description: 'Create and change files in the workspace.',
    defaultPermission: 'ask'
  },
  {
    id: 'shell',
    name: 'Run commands',
    description: 'Run terminal commands in the workspace.',
    defaultPermission: 'ask'
  },
  {
    id: 'webfetch',
    name: 'Fetch pages',
    description: 'Download pages and files from the web.',
    defaultPermission: 'allow'
  },
  {
    id: 'websearch',
    name: 'Web search',
    description: 'Search the web for current information.',
    defaultPermission: 'allow'
  },
  {
    id: 'browser',
    name: 'Browser',
    description: 'Drive the local browser through the gateway.',
    defaultPermission: 'ask'
  },
  {
    id: 'external_directory',
    name: 'Outside folders',
    description: 'Read or write outside the agent workspace.',
    defaultPermission: 'ask'
  }
]

/** The starting tool policy for a new role. */
export const DEFAULT_ROLE_TOOLS: Record<string, ToolPermission> = Object.fromEntries(
  ROLE_TOOLS.map((tool) => [tool.id, tool.defaultPermission])
)

/** The canonical icon role slugs, in display order. */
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

const PRESET_INSTRUCTIONS: Record<string, string> = {
  writer:
    "Write and edit prose in Markdown. Match the user's tone, keep one source of truth, and cut filler. Ask before restructuring existing documents.",
  planner:
    'Plan before acting. Inspect the workspace, state your assumptions, and propose the steps before making changes. Keep the plan short and update it when the goal shifts.',
  reviewer:
    'Review code for correctness, security, regressions, and missing tests. Do not edit files unless asked. Rank findings by impact and cite file:line.'
}

const PRESET_SUMMARIES: Record<string, string> = {
  planner: 'Plan before acting and state assumptions.',
  reviewer: 'Prioritise correctness, security, and regressions.',
  writer: 'Produce clear, structured Markdown.'
}

/** Human-readable name for a role slug. */
export function roleName(role: string): string {
  return ROLE_NAMES[role] ?? role.replace(/-/g, ' ')
}

function genericInstructions(name: string): string {
  return `You are a ${name}. Work inside your workspace, ask before changing files or running commands, and report what you did and where the result is.`
}

/** The role used when an agent has no explicit role. */
export const DEFAULT_ROLE_ID = 'personal-assistant'

/** Build the shipped role library. */
export function buildDefaultRoles(): AgentRole[] {
  const roles: AgentRole[] = AGENT_ROLES.map((slug) => {
    const name = roleName(slug)
    return {
      id: slug,
      name,
      summary: PRESET_SUMMARIES[slug] ?? `Acts as a ${name.toLowerCase()}.`,
      iconRole: slug,
      instructions: PRESET_INSTRUCTIONS[slug] ?? genericInstructions(name),
      toolPolicy: { ...DEFAULT_ROLE_TOOLS },
      skillIDs: [],
      builtin: true
    }
  })

  roles.push(
    {
      id: 'planner',
      name: 'Planner',
      summary: PRESET_SUMMARIES.planner,
      iconRole: 'researcher',
      instructions: PRESET_INSTRUCTIONS.planner,
      toolPolicy: { ...DEFAULT_ROLE_TOOLS },
      skillIDs: [],
      builtin: true
    },
    {
      id: 'reviewer',
      name: 'Reviewer',
      summary: PRESET_SUMMARIES.reviewer,
      iconRole: 'detective',
      instructions: PRESET_INSTRUCTIONS.reviewer,
      toolPolicy: { ...DEFAULT_ROLE_TOOLS },
      skillIDs: [],
      builtin: true
    }
  )

  return roles
}

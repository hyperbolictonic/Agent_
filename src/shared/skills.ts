import type { ToolPermission } from './types'

/** A capability an agent can add on top of its role. */
export interface AgentSkill {
  id: string
  name: string
  summary: string
  /** Appended to the agent's standing instructions when the skill is on. */
  instructions: string
  /** Tool permissions the skill needs, layered over the role's defaults. */
  tools?: Record<string, ToolPermission>
}

/** The skills an agent can add; roles reference the same ids. */
export const AGENT_SKILLS: AgentSkill[] = [
  {
    id: 'web-research',
    name: 'Web research',
    summary: 'Search and read the web, then cite what mattered.',
    instructions:
      'When a question needs current facts, search the web and read the strongest sources. Cite links. Say what you could not verify instead of guessing.',
    tools: { websearch: 'allow', webfetch: 'allow' }
  },
  {
    id: 'browser',
    name: 'Browser',
    summary: 'Drive the local browser for pages that need interaction.',
    instructions:
      'Use the browser when a page needs clicks, a login, or rendered content. Describe what you saw and link the page.',
    tools: { browser: 'ask' }
  },
  {
    id: 'image-generation',
    name: 'Image generation',
    summary: 'Produce images and save them as artifacts.',
    instructions:
      'When asked for an image, generate it, save it inside the workspace, and report the file path. Describe the prompt you used in one line.',
    tools: {}
  },
  {
    id: 'code-review',
    name: 'Code review',
    summary: 'Review changes for correctness, security, and missing tests.',
    instructions:
      'Review rather than rewrite unless asked. Rank findings by impact, cite file:line, and call out missing tests and regressions explicitly.',
    tools: {}
  },
  {
    id: 'shell-tasks',
    name: 'Shell tasks',
    summary: 'Run builds, tests, and CLI tools in the workspace.',
    instructions:
      'Run commands when they answer the question: installs, tests, builds. Show the command, summarise the output, and never hide a failure.',
    tools: { shell: 'ask' }
  }
]

/** Look up a skill by id. */
export function skillByID(id: string): AgentSkill | undefined {
  return AGENT_SKILLS.find((skill) => skill.id === id)
}

/** Resolve a list of skill ids, dropping unknown ones. */
export function resolveSkills(ids: string[]): AgentSkill[] {
  return ids.map((id) => skillByID(id)).filter((skill): skill is AgentSkill => Boolean(skill))
}

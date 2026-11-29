import type { AgentProfile, AgentRole, ModelRef, ToolPermission } from './types'
import type { SpendMode } from './spend'
import { DEFAULT_ROLE_TOOLS } from './roles'
import { resolveSkills } from './skills'

/** A role's instructions with each extra skill appended as its own section. */
export function resolveInstructions(role: AgentRole | undefined, skillIDs: string[]): string {
  const base = role?.instructions.trim() ?? ''
  const skills = resolveSkills(skillIDs)
  const sections = skills.map((skill) => `### ${skill.name}\n\n${skill.instructions.trim()}`)
  return [base, ...sections].filter(Boolean).join('\n\n')
}

/** The role's tool defaults with skill grants layered on top. */
export function resolveTools(
  role: AgentRole | undefined,
  skillIDs: string[]
): Record<string, ToolPermission> {
  const policy: Record<string, ToolPermission> = {
    ...(role?.toolPolicy ?? DEFAULT_ROLE_TOOLS)
  }
  for (const skill of resolveSkills(skillIDs)) {
    for (const [tool, permission] of Object.entries(skill.tools ?? {})) {
      policy[tool] = permission
    }
  }
  return policy
}

/** The model for a spend mode: the agent's slot, then the global default. */
export function resolveModel(
  profile: AgentProfile | undefined,
  defaults: { freeModel?: ModelRef; paidModel?: ModelRef },
  mode: SpendMode
): ModelRef | undefined {
  if (mode === 'paid') return profile?.paidModel ?? defaults.paidModel
  return profile?.freeModel ?? defaults.freeModel
}

/** The role ids and skills an agent resolves to, for display. */
export function resolveAgentSummary(
  profile: AgentProfile | undefined,
  role: AgentRole | undefined
): { roleID: string; skillIDs: string[] } {
  return {
    roleID: role?.id ?? profile?.roleID ?? '',
    skillIDs: [...new Set([...(profile?.skillIDs ?? []), ...(role?.skillIDs ?? [])])]
  }
}

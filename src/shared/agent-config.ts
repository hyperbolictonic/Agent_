import type { AgentProfile, AgentRole, ModelRef, ToolPermission } from './types'
import type { SpendMode } from './spend'
import { DEFAULT_ROLE_TOOLS, ROLE_TOOLS } from './roles'
import { resolveSkills } from './skills'

/** One ordered OpenCode permission rule. */
export interface PermissionRule {
  action: string
  resource: string
  effect: ToolPermission
}

/** A role's instructions, the agent's own sections, and each extra skill. */
export function resolveInstructions(
  role: AgentRole | undefined,
  skillIDs: string[],
  profile?: AgentProfile
): string {
  const base = role?.instructions.trim() ?? ''
  const agentSections = [
    profile?.persona?.trim() ? `## Persona\n\n${profile.persona.trim()}` : '',
    profile?.method?.trim() ? `## How you work\n\n${profile.method.trim()}` : '',
    profile?.output?.trim() ? `## Output\n\n${profile.output.trim()}` : ''
  ].filter(Boolean)
  const skills = resolveSkills(skillIDs).map(
    (skill) => `### ${skill.name}\n\n${skill.instructions.trim()}`
  )
  return [base, ...agentSections, ...skills].filter(Boolean).join('\n\n')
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

/**
 * The resolved tool policy as ordered OpenCode permission rules.
 *
 * Local discovery (`glob`, `grep`) stays allowed; every role tool maps to its
 * own action with the policy's effect, and anything the role does not name
 * falls back to that tool's default.
 */
export function resolvePermissions(
  role: AgentRole | undefined,
  skillIDs: string[]
): PermissionRule[] {
  const policy = resolveTools(role, skillIDs)
  return [
    { action: 'glob', resource: '*', effect: 'allow' },
    { action: 'grep', resource: '*', effect: 'allow' },
    ...ROLE_TOOLS.map((tool) => ({
      action: tool.id,
      resource: '*',
      effect: policy[tool.id] ?? tool.defaultPermission
    }))
  ]
}

/**
 * When to use: pick the model for free or paid work - the agent's slot first,
 * then the global default.
 */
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

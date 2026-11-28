import type { AgentRole } from '../../../../shared/types'

/** Which role origins a filter keeps. */
export type RoleKind = 'all' | 'builtin' | 'custom'

/** Filter roles by a case-insensitive name/summary query and built-in/custom origin. */
export function filterRoles(roles: AgentRole[], query: string, kind: RoleKind): AgentRole[] {
  const term = query.trim().toLowerCase()

  return roles.filter((role) => {
    if (kind === 'builtin' && !role.builtin) return false
    if (kind === 'custom' && role.builtin) return false
    return (
      term === '' ||
      role.name.toLowerCase().includes(term) ||
      role.summary.toLowerCase().includes(term)
    )
  })
}

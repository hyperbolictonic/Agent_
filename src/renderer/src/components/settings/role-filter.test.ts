import { describe, expect, it } from 'vitest'
import type { AgentRole } from '../../../../shared/types'
import { filterRoles } from './role-filter'

function role(patch: Partial<AgentRole>): AgentRole {
  return {
    id: 'role',
    name: 'Role',
    summary: '',
    iconRole: 'researcher',
    instructions: '',
    toolPolicy: {},
    skillIDs: [],
    builtin: true,
    ...patch
  }
}

const roles = [
  role({ id: 'marketer', name: 'Marketer', summary: 'Growth campaigns' }),
  role({ id: 'qa', name: 'QA tester', summary: 'Finds regressions' }),
  role({ id: 'helper', name: 'My helper', summary: 'A custom role', builtin: false })
]

describe('filterRoles', () => {
  it('keeps every role with an empty query and the all filter', () => {
    expect(filterRoles(roles, '', 'all')).toHaveLength(3)
    expect(filterRoles(roles, '   ', 'all')).toHaveLength(3)
  })

  it('matches the name and summary case-insensitively', () => {
    expect(filterRoles(roles, 'MARKET', 'all').map((item) => item.id)).toEqual(['marketer'])
    expect(filterRoles(roles, 'regressions', 'all').map((item) => item.id)).toEqual(['qa'])
  })

  it('keeps built-in or custom roles only', () => {
    expect(filterRoles(roles, '', 'builtin').map((item) => item.id)).toEqual(['marketer', 'qa'])
    expect(filterRoles(roles, '', 'custom').map((item) => item.id)).toEqual(['helper'])
  })

  it('combines the query and the origin filter', () => {
    expect(filterRoles(roles, 'helper', 'builtin')).toHaveLength(0)
    expect(filterRoles(roles, 'helper', 'custom').map((item) => item.id)).toEqual(['helper'])
  })
})

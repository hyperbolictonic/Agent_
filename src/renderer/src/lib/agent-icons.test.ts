import { describe, expect, it } from 'vitest'
import { AGENT_ICON_PACKS, agentIconFor } from './agent-icons'

describe('agent icon packs', () => {
  it('makes the Agent_ pack the default', () => {
    expect(AGENT_ICON_PACKS[0].id).toBe('agent')
    expect(AGENT_ICON_PACKS[0].name).toBe('Agent_')
  })

  it('resolves a role through the pack catalog, including the aliased database role', () => {
    expect(agentIconFor({ kind: 'icon', pack: 'agent', role: 'database-admin' })).toBe(
      'agent-icons/agent/database-admin.webp'
    )
    expect(agentIconFor({ kind: 'icon', pack: 'nope', role: 'coder' })).toBeUndefined()
  })
})

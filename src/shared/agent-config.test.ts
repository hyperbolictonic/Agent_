import { describe, expect, it } from 'vitest'
import type { AgentProfile, AgentRole, ModelRef } from './types'
import { resolveInstructions, resolveModel, resolvePermissions, resolveTools } from './agent-config'

const role: AgentRole = {
  id: 'coder',
  name: 'Coder',
  summary: '',
  iconRole: 'coder',
  instructions: 'Write code that reads well.',
  toolPolicy: { read: 'allow', edit: 'ask', shell: 'ask' },
  skillIDs: [],
  builtin: true
}

const profile: AgentProfile = {
  roleID: 'coder',
  freeModel: { providerID: 'open', id: 'small' },
  skillIDs: ['web-research'],
  persona: 'Direct and skeptical.',
  method: 'Read the change before commenting.',
  output: 'Findings with file:line.'
}

describe('agent configuration', () => {
  it('appends each extra skill to the role instructions', () => {
    const text = resolveInstructions(role, ['web-research', 'code-review'])
    expect(text.startsWith('Write code that reads well.')).toBe(true)
    expect(text).toContain('### Web research')
    expect(text).toContain('### Code review')
    expect(resolveInstructions(undefined, [])).toBe('')
  })

  it('places the agent definition between the role and its skills', () => {
    const text = resolveInstructions(role, ['web-research'], profile)
    expect(text).toContain('## Persona\n\nDirect and skeptical.')
    expect(text).toContain('## How you work\n\nRead the change before commenting.')
    expect(text).toContain('## Output\n\nFindings with file:line.')
    expect(text.indexOf('## Persona')).toBeLessThan(text.indexOf('### Web research'))
  })

  it('maps role and skill policy to ordered permission rules', () => {
    const rules = resolvePermissions(role, ['web-research', 'shell-tasks'])
    const effect = (action: string): string | undefined =>
      rules.find((rule) => rule.action === action)?.effect
    expect(effect('glob')).toBe('allow')
    expect(effect('grep')).toBe('allow')
    expect(effect('read')).toBe('allow')
    expect(effect('edit')).toBe('ask')
    expect(effect('shell')).toBe('ask')
    expect(effect('websearch')).toBe('allow')
    expect(rules.every((rule) => rule.resource === '*')).toBe(true)

    const denied = resolvePermissions(
      { ...role, toolPolicy: { ...role.toolPolicy, shell: 'deny' } },
      []
    )
    expect(denied.find((rule) => rule.action === 'shell')?.effect).toBe('deny')
  })

  it('layers skill tool grants over the role defaults', () => {
    const tools = resolveTools(role, ['web-research', 'shell-tasks'])
    expect(tools.read).toBe('allow')
    expect(tools.websearch).toBe('allow')
    expect(tools.shell).toBe('ask')
    expect(resolveTools(undefined, []).edit).toBe('ask')
  })

  it('resolves the model from the agent slot, then the global default', () => {
    const defaults = {
      freeModel: { providerID: 'open', id: 'global-free' } as ModelRef,
      paidModel: { providerID: 'open', id: 'global-paid' } as ModelRef
    }
    expect(resolveModel(profile, defaults, 'free')).toEqual(profile.freeModel)
    expect(resolveModel(profile, defaults, 'paid')).toEqual(defaults.paidModel)
    expect(resolveModel({ roleID: 'coder', skillIDs: [] }, defaults, 'free')).toEqual(
      defaults.freeModel
    )
    expect(resolveModel(undefined, {}, 'paid')).toBeUndefined()
  })
})

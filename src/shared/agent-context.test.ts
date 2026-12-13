import { describe, expect, it } from 'vitest'
import { stripAgentContext, withAgentContext } from './agent-context'

describe('agent context marker', () => {
  it('round-trips: what the model reads comes back off the user text', () => {
    const sent = withAgentContext('Check the deploy log.', 'dgsg')
    expect(sent).toContain('dgsg')
    expect(stripAgentContext(sent)).toBe('Check the deploy log.')
  })

  it('keeps a multi-line message intact', () => {
    const text = 'First line\n\nSecond paragraph.'
    expect(stripAgentContext(withAgentContext(text, 'dgsg'))).toBe(text)
  })

  it('leaves text without a marker untouched', () => {
    expect(stripAgentContext('Just a question.')).toBe('Just a question.')
    expect(stripAgentContext('[agent-context] not ours')).toBe('[agent-context] not ours')
  })

  it('strips only the leading marker, not a later lookalike', () => {
    const text = 'See [agent-context: x] y inside the text.'
    expect(stripAgentContext(withAgentContext(text, 'dgsg'))).toBe(text)
  })
})

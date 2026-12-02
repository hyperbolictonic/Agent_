import { describe, expect, it } from 'vitest'
import { withOrigin } from './session-relay'

describe('relayed messages', () => {
  it('names the origin and the exact reply call', () => {
    const text = withOrigin('verify #41', { id: 'ses_abc', title: 'Agent_' })
    expect(text).toContain('[from Agent_ (ses_abc) via Agent_]')
    expect(text).toContain('tell_session({ session: "ses_abc", text })')
    expect(text).toContain('/tell ses_abc <message>')
    expect(text.endsWith('verify #41')).toBe(true)
  })

  it('leaves a message alone when the origin is unknown', () => {
    expect(withOrigin('verify #41')).toBe('verify #41')
    expect(withOrigin('verify #41', { id: '', title: 'Agent_' })).toBe('verify #41')
  })
})

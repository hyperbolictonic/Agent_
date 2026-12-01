import { describe, expect, it } from 'vitest'
import type { Bot } from '../../shared/types'
import { buildAgentsDocument } from './workspace'

const bot: Bot = {
  id: 'bot-1',
  name: 'Ada',
  color: '#f97316',
  createdAt: 0,
  workspace: 'C:/tmp/ada',
  profile: { roleID: 'personal-assistant', skillIDs: [] }
}

describe('buildAgentsDocument', () => {
  it('starts with the identity and working rules', () => {
    const document = buildAgentsDocument(bot)
    expect(document.startsWith('# Ada')).toBe(true)
    expect(document).toContain('## Working rules')
    expect(document).not.toContain('## Standing instructions')
  })

  it("says work in another repo or session is not this agent's to start", () => {
    const document = buildAgentsDocument(bot)
    expect(document).toContain('another repo or session is not yours to start')
    expect(document).toContain('which session should take it')
  })

  it('inserts standing instructions before the working rules', () => {
    const document = buildAgentsDocument(bot, '  Review code for regressions.  ')
    expect(document).toContain('## Standing instructions\n\nReview code for regressions.\n')
    expect(document.indexOf('## Standing instructions')).toBeLessThan(
      document.indexOf('## Working rules')
    )
  })

  it('ignores instructions that are only whitespace', () => {
    expect(buildAgentsDocument(bot, '   ')).not.toContain('## Standing instructions')
  })
})

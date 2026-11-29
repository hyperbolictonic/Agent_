import { describe, expect, it } from 'vitest'
import type { Team } from './team-types'
import { combineTeamBriefs, teamMemberKeys } from './team-merge'

function team(name: string, brief: string, members: Team['members']): Team {
  return { id: name, name, brief, members, createdAt: 0, updatedAt: 0 }
}

const LAUNCH = team('Launch', 'Ship the page.', [
  { kind: 'agent', id: 'bot-1', name: 'Ada' },
  { kind: 'opencode', id: 'plan', name: 'Plan' }
])

const REVIEW = team('Review', 'Check accessibility.', [
  { kind: 'agent', id: 'bot-2', name: 'Grace' },
  { kind: 'opencode', id: 'plan', name: 'Plan' }
])

describe('team merging', () => {
  it('keeps each non-empty brief under its team heading', () => {
    expect(combineTeamBriefs([LAUNCH, REVIEW])).toBe(
      '### Launch\n\nShip the page.\n\n### Review\n\nCheck accessibility.'
    )
  })

  it('skips teams without a brief but keeps the rest', () => {
    const empty = team('Empty', '   ', [])
    expect(combineTeamBriefs([LAUNCH, empty])).toBe('### Launch\n\nShip the page.')
    expect(combineTeamBriefs([])).toBe('')
  })

  it('merges rosters once even when two teams share a member', () => {
    const keys = [...teamMemberKeys([LAUNCH, REVIEW])].sort()
    expect(keys).toEqual(['agent:bot-1', 'agent:bot-2', 'opencode:plan'])
  })
})

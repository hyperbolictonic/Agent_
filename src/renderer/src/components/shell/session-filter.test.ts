import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../../../../shared/types'
import { filterSessions } from './session-filter'

function session(id: string, botID: string, title: string): SessionSummary {
  return { id, botID, title, createdAt: 0, updatedAt: 0 }
}

const sessions = [
  session('1', 'alpha', 'Alpha plan'),
  session('2', 'beta', 'Beta review'),
  session('3', 'alpha', 'ALPHA follow-up')
]

describe('filterSessions', () => {
  it('returns everything with no query or agent', () => {
    expect(filterSessions(sessions, '', null)).toHaveLength(3)
  })

  it('matches titles case-insensitively', () => {
    expect(filterSessions(sessions, 'alpha', null).map((item) => item.id)).toEqual(['1', '3'])
  })

  it('filters by agent', () => {
    expect(filterSessions(sessions, '', 'beta').map((item) => item.id)).toEqual(['2'])
  })

  it('combines agent and query', () => {
    expect(filterSessions(sessions, 'follow', 'alpha').map((item) => item.id)).toEqual(['3'])
    expect(filterSessions(sessions, 'follow', 'beta')).toEqual([])
  })

  it('ignores whitespace-only queries', () => {
    expect(filterSessions(sessions, '   ', null)).toHaveLength(3)
  })
})

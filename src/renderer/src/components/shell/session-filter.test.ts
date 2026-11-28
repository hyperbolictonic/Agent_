import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../../../../shared/types'
import { botFilter, filterSessions, openCodeFilter } from './session-filter'

function session(id: string, botID: string, title: string, agent?: string): SessionSummary {
  return { id, botID, title, createdAt: 0, updatedAt: 0, agent }
}

const sessions = [
  session('1', 'alpha', 'Alpha plan', 'build'),
  session('2', 'beta', 'Beta review', 'plan'),
  session('3', 'alpha', 'ALPHA follow-up')
]

describe('filterSessions', () => {
  it('returns everything with no query or agent', () => {
    expect(filterSessions(sessions, '', null)).toHaveLength(3)
  })

  it('matches titles case-insensitively', () => {
    expect(filterSessions(sessions, 'alpha', null).map((item) => item.id)).toEqual(['1', '3'])
  })

  it('filters by app agent', () => {
    expect(filterSessions(sessions, '', botFilter('beta')).map((item) => item.id)).toEqual(['2'])
  })

  it('filters by OpenCode agent', () => {
    expect(filterSessions(sessions, '', openCodeFilter('build')).map((item) => item.id)).toEqual([
      '1'
    ])
    expect(filterSessions(sessions, '', openCodeFilter('plan')).map((item) => item.id)).toEqual([
      '2'
    ])
  })

  it('combines agent and query', () => {
    expect(filterSessions(sessions, 'follow', botFilter('alpha')).map((item) => item.id)).toEqual([
      '3'
    ])
    expect(filterSessions(sessions, 'follow', botFilter('beta'))).toEqual([])
  })

  it('ignores unknown filter kinds', () => {
    expect(filterSessions(sessions, '', 'nonsense')).toHaveLength(3)
  })

  it('ignores whitespace-only queries', () => {
    expect(filterSessions(sessions, '   ', null)).toHaveLength(3)
  })
})

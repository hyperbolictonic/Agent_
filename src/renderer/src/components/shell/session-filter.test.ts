import { describe, expect, it } from 'vitest'
import type { SessionFacets } from '@/stores/app-state'
import type { SessionSummary } from '../../../../shared/types'
import {
  botFilter,
  filterByTitle,
  filterSessions,
  NO_PROJECT,
  openCodeFilter,
  sortSessions,
  type SessionFilterContext
} from './session-filter'

function session(
  id: string,
  botID: string,
  title: string,
  agent?: string,
  updatedAt = 0
): SessionSummary {
  return { id, botID, title, createdAt: 0, updatedAt, agent }
}

const sessions = [
  session('1', 'alpha', 'Alpha plan', 'build', 10),
  session('2', 'beta', 'Beta review', 'plan', 20),
  session('3', 'alpha', 'ALPHA follow-up', 'build', 5)
]

function facets(partial: Partial<SessionFacets> = {}): SessionFacets {
  return { agents: [], projects: [], status: 'all', ...partial }
}

function context(partial: Partial<SessionFilterContext> = {}): SessionFilterContext {
  return {
    projectOf: () => null,
    isRunning: () => false,
    isUnread: () => false,
    needsAttention: () => false,
    ...partial
  }
}

describe('filterByTitle', () => {
  it('matches titles case-insensitively', () => {
    expect(filterByTitle(sessions, 'alpha').map((item) => item.id)).toEqual(['1', '3'])
  })

  it('ignores whitespace-only queries', () => {
    expect(filterByTitle(sessions, '   ')).toHaveLength(3)
  })
})

describe('filterSessions', () => {
  it('returns everything with no facets', () => {
    expect(filterSessions(sessions, '', facets(), context())).toHaveLength(3)
  })

  it('matches any selected app agent', () => {
    expect(
      filterSessions(sessions, '', facets({ agents: [botFilter('beta')] }), context()).map(
        (item) => item.id
      )
    ).toEqual(['2'])
  })

  it('matches any selected OpenCode agent', () => {
    expect(
      filterSessions(sessions, '', facets({ agents: [openCodeFilter('build')] }), context()).map(
        (item) => item.id
      )
    ).toEqual(['1', '3'])
  })

  it('matches several agents at once', () => {
    expect(
      filterSessions(
        sessions,
        '',
        facets({ agents: [botFilter('beta'), openCodeFilter('build')] }),
        context()
      ).map((item) => item.id)
    ).toEqual(['1', '2', '3'])
  })

  it('matches selected projects and sessions without one', () => {
    const projectOf = (item: SessionSummary): string | null =>
      item.id === '1' ? 'site' : item.id === '2' ? 'docs' : null
    expect(
      filterSessions(sessions, '', facets({ projects: ['site'] }), context({ projectOf })).map(
        (item) => item.id
      )
    ).toEqual(['1'])
    expect(
      filterSessions(sessions, '', facets({ projects: [NO_PROJECT] }), context({ projectOf })).map(
        (item) => item.id
      )
    ).toEqual(['3'])
    expect(
      filterSessions(
        sessions,
        '',
        facets({ projects: ['site', 'docs'] }),
        context({ projectOf })
      ).map((item) => item.id)
    ).toEqual(['1', '2'])
  })

  it('filters by running, unread, and needs-attention status', () => {
    const running = context({ isRunning: (item) => item.id === '2' })
    expect(
      filterSessions(sessions, '', facets({ status: 'running' }), running).map((item) => item.id)
    ).toEqual(['2'])

    const unread = context({ isUnread: (item) => item.id === '3' })
    expect(
      filterSessions(sessions, '', facets({ status: 'unread' }), unread).map((item) => item.id)
    ).toEqual(['3'])

    const attention = context({ needsAttention: (item) => item.id === '1' })
    expect(
      filterSessions(sessions, '', facets({ status: 'attention' }), attention).map(
        (item) => item.id
      )
    ).toEqual(['1'])
  })

  it('combines a title query with facets', () => {
    expect(
      filterSessions(sessions, 'follow', facets({ agents: [botFilter('alpha')] }), context()).map(
        (item) => item.id
      )
    ).toEqual(['3'])
  })
})

describe('sortSessions', () => {
  const recent = (item: SessionSummary): number => item.updatedAt
  const base = {
    recentAt: recent,
    projectRecentAt: () => 0,
    projectActiveOf: () => false
  }

  it('sorts recent activity first and floats the active session', () => {
    expect(
      sortSessions(sessions, {
        ...base,
        mode: 'recent',
        isActive: (item) => item.id === '3'
      }).map((item) => item.id)
    ).toEqual(['3', '2', '1'])
  })

  it('sorts by project recency, then active and recent inside the project', () => {
    const projectRecent: Record<string, number> = { '1': 100, '2': 50, '3': 100 }
    expect(
      sortSessions(sessions, {
        ...base,
        mode: 'project',
        isActive: (item) => item.id === '3',
        projectRecentAt: (item) => projectRecent[item.id] ?? 0,
        projectActiveOf: (item) => item.id === '1' || item.id === '3'
      }).map((item) => item.id)
    ).toEqual(['3', '1', '2'])
  })

  it('sorts titles literally for A-Z and Z-A without pinning active sessions', () => {
    const sorted = sortSessions([...sessions].reverse(), {
      ...base,
      mode: 'alphabetical',
      isActive: () => true
    })
    expect(sorted.map((item) => item.title)).toEqual([
      'ALPHA follow-up',
      'Alpha plan',
      'Beta review'
    ])

    const reversed = sortSessions(sessions, {
      ...base,
      mode: 'reverse',
      isActive: () => true
    })
    expect(reversed.map((item) => item.title)).toEqual([
      'Beta review',
      'Alpha plan',
      'ALPHA follow-up'
    ])
  })
})

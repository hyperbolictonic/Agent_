import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../../../../shared/types'
import {
  botFilter,
  filterByProject,
  filterSessions,
  NO_PROJECT,
  openCodeFilter,
  sortSessions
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

describe('filterByProject', () => {
  const projectOf = (item: SessionSummary): string | null => {
    if (item.id === '1') return 'site'
    if (item.id === '2') return 'docs'
    return null
  }

  it('keeps one project', () => {
    expect(filterByProject(sessions, 'site', projectOf).map((item) => item.id)).toEqual(['1'])
  })

  it('keeps sessions without a project', () => {
    expect(filterByProject(sessions, NO_PROJECT, projectOf).map((item) => item.id)).toEqual(['3'])
  })

  it('keeps everything when no project is selected', () => {
    expect(filterByProject(sessions, null, projectOf)).toHaveLength(3)
  })
})

describe('sortSessions', () => {
  const active = (item: SessionSummary): boolean => item.id === '3'
  const names: Record<string, string> = { '1': 'Site', '2': 'Docs' }
  const projectName = (item: SessionSummary): string => names[item.id] ?? ''

  it('sorts recent activity first and floats active sessions', () => {
    const timed = [
      session('1', 'alpha', 'One', undefined, 10),
      session('2', 'alpha', 'Two', undefined, 30),
      session('3', 'alpha', 'Three', undefined, 5)
    ]
    expect(sortSessions(timed, active).map((item) => item.id)).toEqual(['3', '2', '1'])
  })

  it('groups by project name, with no-project first', () => {
    expect(
      sortSessions(sessions, () => false, 'project', projectName).map((item) => item.id)
    ).toEqual(['3', '2', '1'])
  })

  it('keeps active sessions first inside their project group', () => {
    const timed = [
      session('1', 'alpha', 'One', undefined, 10),
      session('2', 'alpha', 'Two', undefined, 30),
      session('3', 'alpha', 'Three', undefined, 5)
    ]
    const sameProject = (item: SessionSummary): string => (item.id === '3' ? '' : 'Site')
    expect(
      sortSessions(timed, (item) => item.id === '1', 'project', sameProject).map((item) => item.id)
    ).toEqual(['3', '1', '2'])
  })
})

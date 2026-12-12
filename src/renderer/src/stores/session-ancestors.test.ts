import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../../../shared/types'
import { expandSessions, sessionAncestorIDs } from './session-ancestors'

function session(id: string, parentID?: string): SessionSummary {
  return { id, botID: 'bot', title: id, createdAt: 0, updatedAt: 0, parentID }
}

describe('sessionAncestorIDs', () => {
  it('returns the whole chain oldest first', () => {
    const sessions = [session('root'), session('mid', 'root'), session('leaf', 'mid')]
    expect(sessionAncestorIDs(sessions, 'leaf')).toEqual(['root', 'mid'])
    expect(sessionAncestorIDs(sessions, 'root')).toEqual([])
  })

  it('stops at a parent that is not in the list', () => {
    const sessions = [session('leaf', 'gone'), session('other', 'leaf')]
    expect(sessionAncestorIDs(sessions, 'other')).toEqual(['leaf'])
  })

  it('stops on a cycle instead of repeating', () => {
    const sessions = [session('a', 'b'), session('b', 'a')]
    expect(sessionAncestorIDs(sessions, 'a')).toEqual(['b'])
  })
})

describe('expandSessions', () => {
  it('adds the ids without dropping existing choices', () => {
    expect(expandSessions({ other: false }, ['a', 'b'])).toEqual({
      other: false,
      a: true,
      b: true
    })
  })

  it('returns the same map when nothing changes', () => {
    const expanded = { a: true }
    expect(expandSessions(expanded, ['a'])).toBe(expanded)
  })
})

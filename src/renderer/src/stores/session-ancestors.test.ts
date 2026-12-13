import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../../../shared/types'
import { sessionAncestorIDs, sessionDescendantIDs } from './session-ancestors'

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

describe('sessionDescendantIDs', () => {
  it('lists children and grandchildren in the list order below the root', () => {
    const sessions = [
      session('root'),
      session('one', 'root'),
      session('leaf', 'one'),
      session('two', 'root'),
      session('other')
    ]
    expect(sessionDescendantIDs(sessions, 'root')).toEqual(['one', 'leaf', 'two'])
    expect(sessionDescendantIDs(sessions, 'one')).toEqual(['leaf'])
    expect(sessionDescendantIDs(sessions, 'other')).toEqual([])
  })

  it('drops a session whose parent link is broken', () => {
    const sessions = [session('root'), session('orphan', 'gone'), session('leaf', 'orphan')]
    expect(sessionDescendantIDs(sessions, 'root')).toEqual([])
  })

  it('stops on a cycle instead of walking for ever', () => {
    const sessions = [session('root'), session('a', 'b'), session('b', 'a')]
    expect(sessionDescendantIDs(sessions, 'root')).toEqual([])
    // Each of the pair is the other's child; the walk must not loop deeper.
    expect(sessionDescendantIDs(sessions, 'a')).toEqual(['b'])
    expect(sessionDescendantIDs(sessions, 'b')).toEqual(['a'])
  })

  it('never lists the root as its own descendant', () => {
    const sessions = [session('root', 'root'), session('child', 'root')]
    expect(sessionDescendantIDs(sessions, 'root')).toEqual(['child'])
  })
})

import { describe, expect, it } from 'vitest'
import type { Mission, MissionCard } from './team-types'
import {
  cardsByStage,
  createsDependencyCycle,
  isCardBlocked,
  isCardDone,
  resolveDependencies
} from './team-workflow'

const stages = [
  { id: 'brief', name: 'Brief' },
  { id: 'build', name: 'Build' },
  { id: 'done', name: 'Done' }
]

function card(patch: Partial<MissionCard>): MissionCard {
  return {
    id: 'card',
    title: 'Card',
    description: '',
    stageID: 'brief',
    assigneeID: null,
    blockedBy: [],
    report: '',
    createdAt: 0,
    updatedAt: 0,
    ...patch
  }
}

function mission(cards: MissionCard[]): Mission {
  return {
    id: 'mission',
    teamID: 'team',
    title: 'Mission',
    goal: '',
    workspace: '/tmp/mission',
    status: 'active',
    stages,
    cards,
    createdAt: 0,
    updatedAt: 0
  }
}

describe('team workflow helpers', () => {
  it('treats the last stage as done', () => {
    expect(isCardDone(card({ stageID: 'done' }), stages)).toBe(true)
    expect(isCardDone(card({ stageID: 'build' }), stages)).toBe(false)
  })

  it('blocks a card until every dependency reaches Done', () => {
    const a = card({ id: 'a', stageID: 'done' })
    const b = card({ id: 'b', blockedBy: ['a'] })
    expect(isCardBlocked(b, mission([a, b]))).toBe(false)

    const open = card({ id: 'c', stageID: 'build' })
    const d = card({ id: 'd', blockedBy: ['c'] })
    expect(isCardBlocked(d, mission([open, d]))).toBe(true)
  })

  it('does not report a done card as blocked', () => {
    const open = card({ id: 'a' })
    const done = card({ id: 'b', stageID: 'done', blockedBy: ['a'] })
    expect(isCardBlocked(done, mission([open, done]))).toBe(false)
  })

  it('groups cards in stage order', () => {
    const groups = cardsByStage([card({ id: 'a', stageID: 'build' }), card({ id: 'b' })], stages)
    expect(groups.map((group) => group.map((item) => item.id))).toEqual([['b'], ['a'], []])
  })

  it('detects dependency cycles', () => {
    const a = card({ id: 'a', blockedBy: ['b'] })
    const b = card({ id: 'b' })
    expect(createsDependencyCycle([a, b], 'b', ['a'])).toBe(true)
    expect(createsDependencyCycle([a, b], 'b', [])).toBe(false)
  })

  it('cleans dependency lists and rejects invalid ones', () => {
    const a = card({ id: 'a' })
    const b = card({ id: 'b', blockedBy: ['a'] })
    expect(resolveDependencies([a, b], 'b', ['a', 'a', 'b'])).toEqual(['a'])
    expect(() => resolveDependencies([a, b], 'b', ['missing'])).toThrow('Dependency not found')
    expect(() => resolveDependencies([a, b], 'a', ['b'])).toThrow('Dependency cycle')
  })
})

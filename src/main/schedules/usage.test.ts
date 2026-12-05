import { describe, expect, it } from 'vitest'
import type { ChatTurn } from '../../shared/types'
import { sumUsage } from './usage'

function assistant(id: string, usage?: ChatTurn['usage']): ChatTurn {
  return { id, role: 'assistant', createdAt: 0, parts: [], usage }
}

describe('sumUsage', () => {
  it('sums tokens and cost across assistant turns', () => {
    const usage = sumUsage([
      assistant('a', {
        cost: 0.01,
        input: 100,
        output: 20,
        reasoning: 5,
        cacheRead: 40,
        cacheWrite: 10
      }),
      assistant('b', {
        cost: 0.02,
        input: 50,
        output: 10,
        reasoning: 0,
        cacheRead: 5,
        cacheWrite: 0
      })
    ])

    expect(usage).toEqual({ cost: 0.03, inputTokens: 150, outputTokens: 30, cachedTokens: 55 })
  })

  it('keeps cost null when no turn reports it', () => {
    const usage = sumUsage([
      assistant('a', { input: 100, output: 20, reasoning: 0, cacheRead: 0, cacheWrite: 0 })
    ])

    expect(usage).toEqual({ cost: null, inputTokens: 100, outputTokens: 20, cachedTokens: 0 })
  })

  it('keeps a reported zero cost apart from an unreported one', () => {
    const usage = sumUsage([
      assistant('a', { cost: 0, input: 100, output: 20, reasoning: 0, cacheRead: 0, cacheWrite: 0 })
    ])

    expect(usage?.cost).toBe(0)
  })

  it('sums only the turns that report cost in a mixed run', () => {
    const usage = sumUsage([
      assistant('a', {
        cost: 0.04,
        input: 10,
        output: 5,
        reasoning: 0,
        cacheRead: 0,
        cacheWrite: 0
      }),
      assistant('b', { input: 10, output: 5, reasoning: 0, cacheRead: 0, cacheWrite: 0 }),
      { id: 'u', role: 'user', createdAt: 0, parts: [] }
    ])

    expect(usage).toEqual({ cost: 0.04, inputTokens: 20, outputTokens: 10, cachedTokens: 0 })
  })

  it('returns null when no turn reports usage', () => {
    expect(
      sumUsage([assistant('a'), { id: 'u', role: 'user', createdAt: 0, parts: [] }])
    ).toBeNull()
    expect(sumUsage([])).toBeNull()
  })
})

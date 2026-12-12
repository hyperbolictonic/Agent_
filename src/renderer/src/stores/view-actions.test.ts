import { describe, expect, it } from 'vitest'
import type { AppState, QuotedReply } from './app-state'
import { createViewActions } from './view-actions'

/** The only slice the quote actions read and write; the rest of AppState is irrelevant. */
interface QuoteState {
  quotes: Record<string, QuotedReply>
}

type StateSetter = Parameters<typeof createViewActions>[0]

interface Harness {
  actions: ReturnType<typeof createViewActions>
  read: () => QuoteState['quotes']
}

/**
 * Drive the real actions over a plain object. Only `quotes` is modelled, so the
 * fake is widened to AppState at the single point where an action reads it.
 */
function createHarness(initial: QuoteState['quotes'] = {}): Harness {
  let state: QuoteState = { quotes: initial }
  const set: StateSetter = (partial) => {
    const next = typeof partial === 'function' ? partial(state as unknown as AppState) : partial
    if (next.quotes) state = { quotes: next.quotes }
  }
  return { actions: createViewActions(set), read: () => state.quotes }
}

const replyA: QuotedReply = {
  sessionID: 'ses_a',
  turnID: 'turn_1',
  name: 'Scout',
  text: 'the first answer',
  source: 'reply'
}

const replyB: QuotedReply = {
  sessionID: 'ses_b',
  turnID: 'turn_2',
  name: 'Builder',
  text: 'the second answer',
  source: 'selection'
}

describe('per-session quotes', () => {
  it('keeps the quote in the first session when a second one is quoted', () => {
    const { actions, read } = createHarness()
    actions.quoteReply(replyA)
    actions.quoteReply(replyB)
    expect(read().ses_a).toEqual(replyA)
    expect(read().ses_b).toEqual(replyB)
  })

  it('clears only the named session', () => {
    const { actions, read } = createHarness()
    actions.quoteReply(replyA)
    actions.quoteReply(replyB)
    actions.clearQuote('ses_a')
    expect(read().ses_a).toBeUndefined()
    expect(read().ses_b).toEqual(replyB)
  })

  it('leaves the record untouched when the session has no quote', () => {
    const { actions, read } = createHarness()
    actions.quoteReply(replyB)
    const before = read()
    actions.clearQuote('ses_missing')
    expect(read()).toBe(before)
  })
})

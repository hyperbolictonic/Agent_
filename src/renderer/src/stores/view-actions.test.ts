import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppState, QuotedReply } from './app-state'
import { createViewActions } from './view-actions'

/** The only slices the actions read and write; the rest of AppState is irrelevant. */
interface ViewState {
  quotes: Record<string, QuotedReply>
  notice: string | null
}

type StateSetter = Parameters<typeof createViewActions>[0]

interface Harness {
  actions: ReturnType<typeof createViewActions>
  read: () => ViewState['quotes']
  notice: () => ViewState['notice']
}

/**
 * Drive the real actions over a plain object. Only `quotes` and `notice` are
 * modelled, so the fake is widened to AppState at the single point where an
 * action reads it.
 */
function createHarness(initial: ViewState['quotes'] = {}): Harness {
  let state: ViewState = { quotes: initial, notice: null }
  const set: StateSetter = (partial) => {
    const next = typeof partial === 'function' ? partial(state as unknown as AppState) : partial
    if (next.quotes) state = { ...state, quotes: next.quotes }
    if (next.notice !== undefined) state = { ...state, notice: next.notice }
  }
  return {
    actions: createViewActions(set),
    read: () => state.quotes,
    notice: () => state.notice
  }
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

describe('transient notice', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows a notice and hides it after its lifetime', () => {
    const { actions, notice } = createHarness()
    actions.notify('Could not summarise this conversation.')
    expect(notice()).toBe('Could not summarise this conversation.')
    vi.advanceTimersByTime(9_000)
    expect(notice()).not.toBeNull()
    vi.advanceTimersByTime(1_000)
    expect(notice()).toBeNull()
  })

  it('replaces the notice and restarts its timer', () => {
    const { actions, notice } = createHarness()
    actions.notify('first')
    vi.advanceTimersByTime(9_000)
    actions.notify('second')
    vi.advanceTimersByTime(9_000)
    expect(notice()).toBe('second')
    vi.advanceTimersByTime(1_000)
    expect(notice()).toBeNull()
  })

  it('dismissing stops the timer that would have cleared a later notice', () => {
    const { actions, notice } = createHarness()
    actions.notify('first')
    vi.advanceTimersByTime(5_000)
    actions.clearNotice()
    expect(notice()).toBeNull()
    actions.notify('second')
    vi.advanceTimersByTime(5_000)
    expect(notice()).toBe('second')
  })
})

import { describe, expect, it, vi } from 'vitest'
import type { OpenCodeConnection } from './connection'
import { OpenCodeSessions } from './sessions'

/** A message the normalizer keeps, so the count maps to chat turns. */
function userMessage(seq: number) {
  return {
    id: `msg_${seq}`,
    type: 'user',
    time: { created: 1_700_000_000_000 + seq },
    text: `m${seq}`
  }
}

/**
 * A client whose list() behaves like the real one: a bounded window per call,
 * following a cursor. The window is deliberately small so a single call cannot
 * return the whole transcript.
 */
function fakeClient(total: number, window: number) {
  const calls: Array<{ limit?: number; cursor?: string }> = []
  const list = vi.fn(async (input: { limit?: number; cursor?: string }) => {
    calls.push({ limit: input.limit, cursor: input.cursor })
    const start = input.cursor ? Number(input.cursor) : 0
    const end = Math.min(start + window, total)
    const data = Array.from({ length: end - start }, (_, i) => userMessage(start + i))
    return { data, cursor: { next: end < total ? String(end) : null } }
  })
  const connection = { connect: async () => ({ message: { list } }) } as unknown as OpenCodeConnection
  return { sessions: new OpenCodeSessions(connection), calls, list }
}

describe('OpenCodeSessions.messages', () => {
  it('reads every page, not just the first window', async () => {
    const { sessions, calls } = fakeClient(130, 50)

    const turns = await sessions.messages('ses_test')

    expect(turns).toHaveLength(130)
    expect(calls).toHaveLength(3)
    expect(calls.every((call) => call.limit === 200)).toBe(true)
    expect(calls.map((call) => call.cursor)).toEqual([undefined, '50', '100'])
  })

  it('returns one page when the transcript fits, without a second call', async () => {
    const { sessions, calls } = fakeClient(12, 50)

    const turns = await sessions.messages('ses_test')

    expect(turns).toHaveLength(12)
    expect(calls).toHaveLength(1)
  })

  it('stops when the cursor repeats instead of looping forever', async () => {
    const list = vi.fn(async () => ({
      data: [userMessage(0)],
      cursor: { next: 'same' }
    }))
    const connection = { connect: async () => ({ message: { list } }) } as unknown as OpenCodeConnection
    const sessions = new OpenCodeSessions(connection)

    const turns = await sessions.messages('ses_test')

    expect(turns).toHaveLength(1)
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('keeps the newest turns that a single bounded read would hide', async () => {
    const { sessions } = fakeClient(86, 50)

    const turns = await sessions.messages('ses_test')

    // The old single call returned the first 50; the whole transcript is here.
    expect(turns).toHaveLength(86)
    expect(turns[turns.length - 1].id).toBe('msg_85')
  })
})

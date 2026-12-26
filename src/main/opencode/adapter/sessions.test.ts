import { describe, expect, it, vi } from 'vitest'
import type { OpenCodeConnection } from './connection'
import { OpenCodeSessions } from './sessions'

/** A message the normalizer keeps, so the count maps to chat turns. */
function userMessage(seq: number): {
  id: string
  type: 'user'
  time: { created: number }
  text: string
} {
  return {
    id: `msg_${seq}`,
    type: 'user',
    time: { created: 1_700_000_000_000 + seq },
    text: `m${seq}`
  }
}

type ListInput = { order?: string; limit?: number; cursor?: string }

/**
 * A client whose list() behaves like the real one: a bounded window per call,
 * following a cursor, and a cursor that cannot be combined with an order.
 */
function fakeClient(
  total: number,
  window: number
): { sessions: OpenCodeSessions; calls: ListInput[]; list: ReturnType<typeof vi.fn> } {
  const calls: ListInput[] = []
  const list = vi.fn(async (input: ListInput) => {
    calls.push({ order: input.order, limit: input.limit, cursor: input.cursor })
    if (input.cursor !== undefined && input.order !== undefined) {
      throw new Error('InvalidCursorError: Cursor cannot be combined with order')
    }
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

  it('sends the order only on the first page, because a cursor rejects it', async () => {
    const { sessions, calls } = fakeClient(130, 50)

    await sessions.messages('ses_test')

    expect(calls.map((call) => call.order)).toEqual(['asc', undefined, undefined])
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

describe('OpenCodeSessions.prompt', () => {
  it('passes the message id, delivery and files through to the session prompt', async () => {
    const prompt = vi.fn(async () => ({}))
    const connection = {
      connect: async () => ({ session: { prompt } })
    } as unknown as OpenCodeConnection
    const sessions = new OpenCodeSessions(connection)
    const files = [
      {
        uri: 'data:text/plain;base64,aGVsbG8=',
        name: 'notes.txt',
        source: { type: 'inline' as const }
      }
    ]

    await sessions.prompt('ses_1', 'hello', { id: 'msg_1', delivery: 'queue', files })

    expect(prompt).toHaveBeenCalledWith({
      sessionID: 'ses_1',
      text: 'hello',
      id: 'msg_1',
      delivery: 'queue',
      files
    })
  })
})

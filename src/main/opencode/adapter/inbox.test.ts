import { describe, expect, it, vi } from 'vitest'
import type { OpenCodeConnection } from './connection'
import { clearInbox, compactionPending } from './inbox'

/** A connection whose inbox holds the given undelivered items. */
function connection(items: Array<{ type: string; id?: string }>, cancel = vi.fn(async () => undefined)): {
  connection: OpenCodeConnection
  cancel: typeof cancel
} {
  return {
    connection: {
      connect: async () => ({
        session: { inbox: { list: async () => items, cancel } }
      })
    } as unknown as OpenCodeConnection,
    cancel
  }
}

describe('compactionPending', () => {
  it('reports a compaction that has not been delivered yet', async () => {
    const items = [{ type: 'user' }, { type: 'compaction' }]

    expect(await compactionPending(connection(items).connection, 'ses_1')).toBe(true)
  })

  it('reports false when only delivered or other work is listed', async () => {
    const items = [{ type: 'user' }, { type: 'synthetic' }, { type: 'move' }]

    expect(await compactionPending(connection(items).connection, 'ses_1')).toBe(false)
  })
})

describe('clearInbox', () => {
  it('cancels every queued item and reports how many went', async () => {
    const items = [
      { type: 'user', id: 'a' },
      { type: 'user', id: 'b' }
    ]
    const { connection: conn, cancel } = connection(items)

    expect(await clearInbox(conn, 'ses_1')).toBe(2)
    expect(cancel.mock.calls).toEqual([
      [{ sessionID: 'ses_1', inboxID: 'a' }],
      [{ sessionID: 'ses_1', inboxID: 'b' }]
    ])
  })

  it('does nothing when the queue is empty', async () => {
    const { connection: conn, cancel } = connection([])

    expect(await clearInbox(conn, 'ses_1')).toBe(0)
    expect(cancel).not.toHaveBeenCalled()
  })
})

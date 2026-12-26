import { describe, expect, it, vi } from 'vitest'
import type { OpenCodeConnection } from './connection'
import { clearInbox, compactionPending, inboxMessages, setInboxDelivery } from './inbox'

type InboxItem = {
  type: string
  id?: string
  delivery?: string
  time?: { created: number }
  payload?: { text?: string; files?: Array<{ name?: string }> }
}

/** A connection whose inbox holds the given undelivered items. */
function connection(
  items: InboxItem[],
  cancel = vi.fn(async () => undefined),
  update = vi.fn(async () => undefined)
): {
  connection: OpenCodeConnection
  cancel: typeof cancel
  update: typeof update
} {
  return {
    connection: {
      connect: async () => ({
        session: { inbox: { list: async () => items, cancel, update } }
      })
    } as unknown as OpenCodeConnection,
    cancel,
    update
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

describe('inboxMessages', () => {
  it('lists only user items with their visible text, delivery and file names', async () => {
    const items: InboxItem[] = [
      { type: 'compaction', id: 'c1' },
      {
        type: 'user',
        id: 'msg_1',
        delivery: 'queue',
        time: { created: 42 },
        payload: {
          text: '[agent-context: build] The assistant reply before this was written by build.\n\nhurry',
          files: [{ name: 'notes.md' }, {}]
        }
      },
      { type: 'user', id: 'msg_2', delivery: 'steer', payload: { text: 'now' } }
    ]
    const { connection: conn } = connection(items)

    expect(await inboxMessages(conn, 'ses_1')).toEqual([
      {
        id: 'msg_1',
        text: 'hurry',
        delivery: 'queue',
        createdAt: 42,
        files: ['notes.md', 'Attachment']
      },
      { id: 'msg_2', text: 'now', delivery: 'steer', createdAt: expect.any(Number) }
    ])
  })

  it('returns an empty list when nothing is waiting', async () => {
    const { connection: conn } = connection([])
    expect(await inboxMessages(conn, 'ses_1')).toEqual([])
  })
})

describe('setInboxDelivery', () => {
  it('updates one pending message to steer', async () => {
    const { connection: conn, update } = connection([])

    await setInboxDelivery(conn, 'ses_1', 'msg_1', 'steer')

    expect(update.mock.calls).toEqual([
      [{ sessionID: 'ses_1', inboxID: 'msg_1', delivery: 'steer' }]
    ])
  })
})

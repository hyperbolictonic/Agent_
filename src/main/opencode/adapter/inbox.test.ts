import { describe, expect, it } from 'vitest'
import type { OpenCodeConnection } from './connection'
import { compactionPending } from './inbox'

/** A connection whose inbox holds the given undelivered items. */
function connection(items: Array<{ type: string }>): OpenCodeConnection {
  return {
    connect: async () => ({
      session: { inbox: { list: async () => items } }
    })
  } as unknown as OpenCodeConnection
}

describe('compactionPending', () => {
  it('reports a compaction that has not been delivered yet', async () => {
    const items = [{ type: 'user' }, { type: 'compaction' }]

    expect(await compactionPending(connection(items), 'ses_1')).toBe(true)
  })

  it('reports false when only delivered or other work is listed', async () => {
    const items = [{ type: 'user' }, { type: 'synthetic' }, { type: 'move' }]

    expect(await compactionPending(connection(items), 'ses_1')).toBe(false)
  })
})

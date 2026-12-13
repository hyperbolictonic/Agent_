import { describe, expect, it } from 'vitest'
import type { OpenCodeConnection } from './connection'
import { compactionState } from './compaction-state'

/** A connection whose message lookup returns one fixed result or throws. */
function connection(result: object | Error): OpenCodeConnection {
  return {
    connect: async () => ({
      session: {
        message: {
          get: async () => {
            if (result instanceof Error) throw result
            return result
          }
        }
      }
    })
  } as unknown as OpenCodeConnection
}

describe('compactionState', () => {
  it('maps the three compaction message states', async () => {
    const cases = [
      { type: 'compaction', status: 'completed' },
      { type: 'compaction', status: 'failed' },
      { type: 'compaction', status: 'running' }
    ]

    for (const message of cases) {
      expect(await compactionState(connection(message), 'ses_1', 'msg_1')).toBe(message.status)
    }
  })

  it('treats another message type as unknown', async () => {
    expect(await compactionState(connection({ type: 'user' }), 'ses_1', 'msg_1')).toBe('unknown')
  })

  it('treats an unreadable message as unknown', async () => {
    expect(
      await compactionState(connection(new Error('message not found')), 'ses_1', 'msg_1')
    ).toBe('unknown')
  })
})

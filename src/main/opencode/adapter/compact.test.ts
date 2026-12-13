import { describe, expect, it, vi } from 'vitest'
import { compactSession } from './compact'
import type { OpenCodeConnection } from './connection'

describe('compactSession', () => {
  it('asks the connected client to compact the named session and returns its id', async () => {
    const compact = vi.fn(async () => ({ id: 'msg_1' }))
    const connection = {
      connect: async () => ({ session: { compact } })
    } as unknown as OpenCodeConnection

    const admitted = await compactSession(connection, 'ses_1')

    expect(compact).toHaveBeenCalledWith({ sessionID: 'ses_1' })
    expect(admitted).toEqual({ id: 'msg_1' })
  })

  it('propagates a refusal so the caller knows the summary did not start', async () => {
    const connection = {
      connect: async () => ({
        session: {
          compact: async () => {
            throw new Error('Session is busy')
          }
        }
      })
    } as unknown as OpenCodeConnection

    await expect(compactSession(connection, 'ses_1')).rejects.toThrow('Session is busy')
  })
})

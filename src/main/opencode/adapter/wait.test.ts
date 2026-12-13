import { describe, expect, it, vi } from 'vitest'
import type { OpenCodeConnection } from './connection'
import { waitSession } from './wait'

describe('waitSession', () => {
  it('waits on the non-deprecated experimental endpoint', async () => {
    const wait = vi.fn(async () => undefined)
    const connection = {
      connect: async () => ({ experimental: { session: { wait } } })
    } as unknown as OpenCodeConnection

    await waitSession(connection, 'ses_1')

    expect(wait).toHaveBeenCalledWith({ sessionID: 'ses_1' })
  })

  it('propagates a service failure', async () => {
    const connection = {
      connect: async () => ({
        experimental: {
          session: {
            wait: async () => {
              throw new Error('Service unavailable')
            }
          }
        }
      })
    } as unknown as OpenCodeConnection

    await expect(waitSession(connection, 'ses_1')).rejects.toThrow('Service unavailable')
  })
})

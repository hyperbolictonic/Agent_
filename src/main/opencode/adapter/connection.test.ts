import { beforeEach, describe, expect, it, vi } from 'vitest'

const discover = vi.fn()
const ensure = vi.fn()
const stop = vi.fn()
const make = vi.fn(() => ({ server: { info: async () => ({ version: '2.3.0' }) } }))

vi.mock('@opencode/client', () => ({ OpenCode: { make } }))
vi.mock('@opencode/client/service', () => ({
  Service: {
    discover,
    ensure,
    stop,
    headers: () => ({ authorization: 'Basic test' })
  }
}))

const { OpenCodeConnection } = await import('./connection')

const shared = { url: 'http://127.0.0.1:28894', auth: undefined }
const ours = { url: 'http://127.0.0.1:19001', auth: undefined }

beforeEach(() => {
  discover.mockReset()
  ensure.mockReset()
  stop.mockReset()
  make.mockClear()
})

describe('OpenCodeConnection', () => {
  it('reuses a service it did not start and never stops it', async () => {
    discover.mockResolvedValue(shared)
    const connection = new OpenCodeConnection(async () => ({ GOOGLE_CLIENT_ID: 'id' }))

    await connection.connect()
    await connection.restart()

    expect(ensure).not.toHaveBeenCalled()
    // The registration belongs to another process; stopping it would end its sessions.
    expect(stop).not.toHaveBeenCalled()
  })

  it('starts a service with credentials only when none is registered', async () => {
    discover.mockResolvedValue(undefined)
    ensure.mockResolvedValue(ours)
    const connection = new OpenCodeConnection(async () => ({ GOOGLE_CLIENT_ID: 'id' }))

    await connection.connect()

    expect(ensure).toHaveBeenCalledWith({ env: { GOOGLE_CLIENT_ID: 'id' } })
  })

  it('replaces the service it started, because that one is its own to replace', async () => {
    discover.mockResolvedValue(undefined)
    ensure.mockResolvedValue(ours)
    const connection = new OpenCodeConnection(async () => ({ GOOGLE_CLIENT_ID: 'id' }))

    await connection.connect()
    await connection.restart()

    expect(stop).toHaveBeenCalledTimes(1)
    expect(ensure).toHaveBeenCalledTimes(2)
  })

  it('reports a connection failure without throwing', async () => {
    discover.mockRejectedValue(new Error('service unavailable'))
    const connection = new OpenCodeConnection()

    const status = await connection.status()

    expect(status.status).toBe('disconnected')
    expect(status.error).toContain('service unavailable')
  })
})

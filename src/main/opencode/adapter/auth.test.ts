import { describe, expect, it, vi } from 'vitest'
import { OpenCodeAuth } from './auth'
import type { Client, OpenCodeConnection } from './connection'

/** One OAuth attempt as OpenCode returns it, before the adapter maps it. */
const ATTEMPT = {
  attemptID: 'att_1',
  url: 'https://example.test/sign-in',
  instructions: 'Sign in, then paste the code',
  mode: 'code',
  paste: true,
  time: { created: 1, expires: 2 }
}

/** A connection whose one client is the fake under test. */
function fakeConnection(client: Client): OpenCodeConnection {
  return { connect: async () => client } as unknown as OpenCodeConnection
}

/** The parts of OpenCode's client one auth test substitutes. */
function fakeClient(options: {
  servers: Array<{ name: string; integrationID?: string }>
  methods?: Array<{ id: string; type: 'oauth' | 'key' | 'env' }>
  attempt?: unknown
  status?: () => Promise<unknown>
  cancel?: () => Promise<void>
}): {
  client: Client
  connect: ReturnType<typeof vi.fn>
  status: ReturnType<typeof vi.fn>
  complete: ReturnType<typeof vi.fn>
  cancel: ReturnType<typeof vi.fn>
} {
  const connect = vi.fn(async () => ({ data: options.attempt ?? ATTEMPT }))
  const status = vi.fn(options.status ?? (async () => ({ data: { status: 'pending', time: {} } })))
  const complete = vi.fn(async () => {})
  const cancel = vi.fn(options.cancel ?? (async () => {}))
  const client = {
    mcp: { list: vi.fn(async () => ({ data: options.servers })) },
    integration: {
      get: vi.fn(async () => ({
        data: {
          id: 'int_sentry',
          name: 'Sentry',
          methods: options.methods ?? [{ id: 'm_oauth', type: 'oauth' }],
          connections: []
        }
      })),
      oauth: { connect, status, complete, cancel }
    }
  } as unknown as Client
  return { client, connect, status, complete, cancel }
}

describe('OpenCodeAuth.start', () => {
  it('picks the oauth method and maps the attempt', async () => {
    const { client, connect } = fakeClient({
      servers: [{ name: 'sentry', integrationID: 'int_sentry' }],
      methods: [
        { id: 'm_env', type: 'env' },
        { id: 'm_key', type: 'key' },
        { id: 'm_oauth', type: 'oauth' }
      ]
    })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await expect(auth.start('/ws', 'sentry')).resolves.toEqual({
      server: 'sentry',
      integrationID: 'int_sentry',
      attemptID: 'att_1',
      url: 'https://example.test/sign-in',
      instructions: 'Sign in, then paste the code',
      mode: 'code',
      paste: true,
      expires: 2
    })
    expect(connect).toHaveBeenCalledWith({
      integrationID: 'int_sentry',
      methodID: 'm_oauth',
      location: { directory: '/ws' }
    })
  })

  it('refuses a server the workspace does not configure', async () => {
    const { client } = fakeClient({ servers: [{ name: 'other', integrationID: 'int_other' }] })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await expect(auth.start('/ws', 'sentry')).rejects.toThrow(
      'MCP server "sentry" is not configured for this workspace.'
    )
  })

  it('refuses a server OpenCode has no sign-in record for', async () => {
    const { client } = fakeClient({ servers: [{ name: 'sentry' }] })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await expect(auth.start('/ws', 'sentry')).rejects.toThrow(
      'OpenCode has no sign-in information for "sentry".'
    )
  })

  it('refuses a server whose methods are all key or env', async () => {
    const { client } = fakeClient({
      servers: [{ name: 'sentry', integrationID: 'int_sentry' }],
      methods: [
        { id: 'm_key', type: 'key' },
        { id: 'm_env', type: 'env' }
      ]
    })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await expect(auth.start('/ws', 'sentry')).rejects.toThrow(
      '"sentry" does not use OAuth sign-in.'
    )
  })
})

describe('OpenCodeAuth.status', () => {
  const attempt = { integrationID: 'int_sentry', attemptID: 'att_1' }

  it('maps pending, complete and expired without a message', async () => {
    for (const state of ['pending', 'complete', 'expired'] as const) {
      const { client } = fakeClient({
        servers: [],
        status: async () => ({ data: { status: state, time: {} } })
      })
      const auth = new OpenCodeAuth(fakeConnection(client))

      await expect(auth.status('/ws', attempt)).resolves.toEqual({ status: state })
    }
  })

  it('carries the reason when the attempt failed', async () => {
    const { client } = fakeClient({
      servers: [],
      status: async () => ({ data: { status: 'failed', message: 'access denied', time: {} } })
    })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await expect(auth.status('/ws', attempt)).resolves.toEqual({
      status: 'failed',
      message: 'access denied'
    })
  })
})

describe('OpenCodeAuth.complete', () => {
  it('passes the pasted code through', async () => {
    const { client, complete } = fakeClient({ servers: [] })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await auth.complete('/ws', { integrationID: 'int_sentry', attemptID: 'att_1' }, '123456')

    expect(complete).toHaveBeenCalledWith({
      integrationID: 'int_sentry',
      attemptID: 'att_1',
      code: '123456',
      location: { directory: '/ws' }
    })
  })
})

describe('OpenCodeAuth.cancel', () => {
  const attempt = { integrationID: 'int_sentry', attemptID: 'att_1' }

  it('swallows an attempt that is already gone', async () => {
    const { client } = fakeClient({
      servers: [],
      cancel: async () => {
        throw { _tag: 'IntegrationAttemptNotFoundError', message: 'attempt not found' }
      }
    })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await expect(auth.cancel('/ws', attempt)).resolves.toBeUndefined()
  })

  it('keeps another failure visible', async () => {
    const { client } = fakeClient({
      servers: [],
      cancel: async () => {
        throw new Error('service offline')
      }
    })
    const auth = new OpenCodeAuth(fakeConnection(client))

    await expect(auth.cancel('/ws', attempt)).rejects.toThrow('service offline')
  })
})

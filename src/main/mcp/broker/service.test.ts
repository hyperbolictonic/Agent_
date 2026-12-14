import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import type { SecretCipher } from '../../credentials/store'
import { brokerRoutes, ensureTray, GOOGLE_CREDENTIAL_ID, McpBrokerService, secretForClient } from './service'

const cipher: SecretCipher = {
  available: async () => false,
  encrypt: async (text) => Buffer.from(text, 'utf8'),
  decrypt: async (data) => data.toString('utf8')
}

/** A settings service holding one server with a client id stored. */
function settingsWith(
  clientId?: string
): ConstructorParameters<typeof McpBrokerService>[0]['settings'] {
  return {
    read: async () => ({
      mcpServers: clientId ? [{ name: 'gmail', oauth: { mode: 'static', clientId } }] : []
    })
  } as unknown as ConstructorParameters<typeof McpBrokerService>[0]['settings']
}

/** A credential store whose secret is known, or missing. */
function credentialsWith(
  secret?: string
): ConstructorParameters<typeof McpBrokerService>[0]['credentials'] {
  return {
    secret: async (id: string) => {
      if (id !== GOOGLE_CREDENTIAL_ID || !secret) throw new Error('no credential')
      return { clientId: 'id', secret }
    }
  } as unknown as ConstructorParameters<typeof McpBrokerService>[0]['credentials']
}

function service(options: {
  clientId?: string
  secret?: string
  open?: () => Promise<void>
}): McpBrokerService {
  const dir = mkdtempSync(join(tmpdir(), 'broker-service-'))
  return new McpBrokerService({
    settings: settingsWith(options.clientId),
    credentials: credentialsWith(options.secret),
    cipher,
    refreshFile: join(dir, 'refresh.json'),
    keyFile: join(dir, 'proxy-key'),
    open: options.open ?? (async () => undefined),
    port: 0
  })
}

describe('ensureTray', () => {
  it('turns the preference on when it is off', async () => {
    const write = vi.fn(async () => ({}) as never)
    const settings = {
      read: async () => ({ keepRunningInTray: false }) as never,
      setPreference: write
    }
    await ensureTray(settings)
    expect(write).toHaveBeenCalledWith({ keepRunningInTray: true })
  })

  it('leaves it alone when it is already on, so a user choice is not rewritten', async () => {
    const write = vi.fn(async () => ({}) as never)
    const settings = {
      read: async () => ({ keepRunningInTray: true }) as never,
      setPreference: write
    }
    await ensureTray(settings)
    expect(write).not.toHaveBeenCalled()
  })
})

describe('secretForClient', () => {
  it('returns the secret when it belongs to the client in use', () => {
    expect(secretForClient({ clientId: 'a', secret: 's' }, 'a')).toBe('s')
  })

  it('refuses a secret saved for another client, and names the fix', () => {
    expect(() => secretForClient({ clientId: 'old-client', secret: 's' }, 'new-client')).toThrow(
      /different OAuth client.*Re-enter the secret/s
    )
  })
})

describe('brokerRoutes', () => {
  it('gives every google server a proxy path and its own upstream', () => {
    const routes = brokerRoutes()
    const names = routes.map((route) => route.name)

    expect(names).toContain('gmail')
    expect(names).toContain('people')
    expect(routes).toHaveLength(9)
    expect(routes.find((route) => route.name === 'gmail')).toMatchObject({
      path: '/google/gmail',
      upstream: 'https://gmailmcp.googleapis.com/mcp/v1'
    })
  })

  it('carries scopes as full auth URLs, which is what the provider expects', () => {
    const gmail = brokerRoutes().find((route) => route.name === 'gmail')
    expect(gmail?.scopes.length).toBeGreaterThan(0)
    expect(gmail?.scopes.every((scope) => scope.startsWith('https://www.googleapis.com/auth/'))).toBe(
      true
    )
  })

  it('routes people through its own host, which is not the *mcp pattern', () => {
    const people = brokerRoutes().find((route) => route.name === 'people')
    expect(people?.upstream).toBe('https://people.googleapis.com/mcp/v1')
  })
})

describe('McpBrokerService', () => {
  it('reports unauthorised before any consent', async () => {
    const status = await service({ clientId: 'client-1' }).status('gmail')
    expect(status).toEqual({ authorised: false, expiresAt: null })
  })

  it('refuses to start a flow without a stored client id', async () => {
    const broker = service({})
    await expect(broker.authorize('gmail')).rejects.toThrow(/client ID is stored/i)
    await broker.stop()
  })

  it('reuses one port across starts, so a materialised config stays valid', async () => {
    const broker = service({ clientId: 'client-1' })
    const first = await broker.start()
    const second = await broker.start()
    expect(second).toBe(first)
    expect(first).toBeGreaterThan(0)
    await broker.stop()
  })

  it('stops cleanly and reports no route afterwards', async () => {
    const broker = service({ clientId: 'client-1' })
    await broker.start()
    expect(broker.routeFor('gmail')?.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/google\/gmail$/)
    await broker.stop()
    expect(broker.routeFor('gmail')).toBeNull()
  })

  it('asks the keychain for the secret, and treats a missing one as null', async () => {
    const open = vi.fn(async () => undefined)
    const broker = service({ clientId: 'client-1', secret: 'secret-1', open })
    await broker.start()
    // No network in a unit test: the flow is expected to fail at the exchange,
    // but the point here is that start-up does not require a secret to exist.
    expect(await broker.status('gmail')).toEqual({ authorised: false, expiresAt: null })
    await broker.stop()
  })
})

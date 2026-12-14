import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { McpBroker, type BrokerServer } from './broker'
import { RefreshTokenStore, type RefreshCipher } from './refresh-store'
import { TokenCache } from './token-cache'

const server: BrokerServer = {
  name: 'gmail',
  path: '/google/gmail',
  upstream: 'https://gmailmcp.googleapis.com/mcp/v1',
  scopes: ['https://www.googleapis.com/auth/gmail.readonly']
}

const cipher: RefreshCipher = {
  available: async () => true,
  encrypt: async (text) => Buffer.from(`enc:${text}`),
  decrypt: async (data) => data.toString().slice(4)
}

function tokenBody(body: Record<string, unknown>): Response {
  return { ok: true, status: 200, json: async () => body } as unknown as Response
}

async function setup(deps: {
  fetch?: typeof fetch
  now?: () => number
  stored?: string
  cacheTokens?: { accessToken: string; expiresAt: number }
  /** Point the route at a port nothing listens on, so the proxy fails fast. */
  deadUpstream?: boolean
}): Promise<{ broker: McpBroker; refresh: RefreshTokenStore; cache: TokenCache }> {
  const dir = await mkdtemp(join(tmpdir(), 'broker-'))
  const refresh = new RefreshTokenStore(join(dir, 'refresh.json'), cipher)
  if (deps.stored) await refresh.write('gmail', deps.stored)
  const cache = new TokenCache(60_000, deps.now ?? (() => 0))
  if (deps.cacheTokens) cache.set('gmail', deps.cacheTokens)
  const route = deps.deadUpstream
    ? { ...server, upstream: 'http://127.0.0.1:1/mcp/v1' }
    : server
  const broker = new McpBroker([route], {
    clientId: async () => 'client-1',
    refresh,
    cache,
    open: vi.fn(async () => undefined),
    ...(deps.fetch ? { fetch: deps.fetch } : {}),
    ...(deps.now ? { now: deps.now } : {})
  })
  return { broker, refresh, cache }
}

/** A browser that consents immediately by hitting the loopback callback. */
function consentingOpen(): (url: string) => Promise<void> {
  return async (url) => {
    const params = new URL(url).searchParams
    const redirect = params.get('redirect_uri') as string
    const state = params.get('state') as string
    void fetch(`${redirect}?code=code-1&state=${state}`)
  }
}

describe('McpBroker.authorize', () => {
  it('stores the refresh token and caches the access token after consent', async () => {
    const sent = vi.fn(async () =>
      tokenBody({ access_token: 'at-1', refresh_token: 'rt-1', expires_in: 3600 })
    )
    const dir = await mkdtemp(join(tmpdir(), 'broker-'))
    const refresh = new RefreshTokenStore(join(dir, 'refresh.json'), cipher)
    const cache = new TokenCache(60_000, () => 0)
    const broker = new McpBroker([server], {
      clientId: async () => 'client-1',
      refresh,
      cache,
      open: consentingOpen(),
      fetch: sent as unknown as typeof fetch,
      now: () => 0
    })

    await broker.authorize('gmail')

    expect(cache.usable('gmail')).toBe('at-1')
    expect(await refresh.read('gmail')).toBe('rt-1')
    expect(await broker.isAuthorized('gmail')).toBe(true)
  })

  it('asks for the offline access that makes rotation possible', async () => {
    const opened: string[] = []
    const dir = await mkdtemp(join(tmpdir(), 'broker-'))
    const broker = new McpBroker([server], {
      clientId: async () => 'client-1',
      refresh: new RefreshTokenStore(join(dir, 'r.json'), cipher),
      cache: new TokenCache(60_000, () => 0),
      open: async (url) => {
        opened.push(url)
        const params = new URL(url).searchParams
        void fetch(`${params.get('redirect_uri')}?code=c&state=${params.get('state')}`)
      },
      fetch: (async () => tokenBody({ access_token: 'a', expires_in: 3600 })) as unknown as typeof fetch,
      now: () => 0
    })

    await broker.authorize('gmail')

    const params = new URL(opened[0]).searchParams
    expect(params.get('access_type')).toBe('offline')
    expect(params.get('prompt')).toBe('consent')
    expect(params.get('code_challenge_method')).toBe('S256')
  })

  it('refuses a server it does not broker', async () => {
    const { broker } = await setup({})

    await expect(broker.authorize('drive')).rejects.toThrow(/No brokered MCP server/)
  })
})

describe('McpBroker tokens', () => {
  it('serves a live token without calling the token endpoint', async () => {
    const sent = vi.fn()
    const { broker } = await setup({
      fetch: sent as unknown as typeof fetch,
      cacheTokens: { accessToken: 'live', expiresAt: 3_600_000 },
      deadUpstream: true
    })

    expect(await broker.isAuthorized('gmail')).toBe(true)
    await broker.start()
    const route = broker.routeFor('gmail')!
    const response = await fetch(route.url, { method: 'POST', headers: route.headers })
    // The upstream is unreachable in a test, so 502 proves the token step passed.
    expect(response.status).toBe(502)
    expect(sent).not.toHaveBeenCalled()
    await broker.stop()
  })

  it('refreshes silently from the stored token when the access token expired', async () => {
    const sent = vi.fn(async () => tokenBody({ access_token: 'fresh', expires_in: 3600 }))
    let now = 5_000_000
    const { broker, cache } = await setup({
      fetch: sent as unknown as typeof fetch,
      now: () => now,
      stored: 'rt-1',
      deadUpstream: true
    })

    await broker.start()
    const route = broker.routeFor('gmail')!
    const response = await fetch(route.url, { method: 'POST', headers: route.headers })

    expect(sent).toHaveBeenCalledTimes(1)
    expect(cache.usable('gmail')).toBe('fresh')
    expect(response.status).toBe(502)
    now += 1
    await broker.stop()
  })

  it('forgets a refresh token the provider rejected, so it cannot retry forever', async () => {
    const sent = vi.fn(async () =>
      ({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) }) as unknown as Response
    )
    const { broker, refresh } = await setup({
      fetch: sent as unknown as typeof fetch,
      stored: 'dead-token',
      deadUpstream: true
    })

    await broker.start()
    const route = broker.routeFor('gmail')!
    const response = await fetch(route.url, { method: 'POST', headers: route.headers })

    expect(response.status).toBe(401)
    expect(response.headers.get('x-agent-mcp-auth')).toBe('required')
    expect(await refresh.read('gmail')).toBeNull()
    await broker.stop()
  })

  it('keeps the refresh token when the token endpoint failed transiently', async () => {
    const sent = vi.fn(
      async () => ({ ok: false, status: 503, json: async () => ({}) }) as unknown as Response
    )
    const { broker, refresh } = await setup({
      fetch: sent as unknown as typeof fetch,
      stored: 'rt-live',
      deadUpstream: true
    })

    await broker.start()
    const route = broker.routeFor('gmail')!
    const response = await fetch(route.url, { method: 'POST', headers: route.headers })

    // The caller is told to re-authorise for now, but the stored grant survives,
    // so the next attempt after the outage works without a sign-in.
    expect(response.status).toBe(401)
    expect(await refresh.read('gmail')).toBe('rt-live')
    await broker.stop()
  })

  it.each([
    ['a refused client pair', 400, 'invalid_client'],
    ['a 401 without a grant code', 401, undefined]
  ])('keeps the grant on %s, which a settings fix can cure', async (_label, status, code) => {
    const sent = vi.fn(
      async () =>
        ({
          ok: false,
          status,
          json: async () => (code ? { error: code } : {})
        }) as unknown as Response
    )
    const { broker, refresh } = await setup({
      fetch: sent as unknown as typeof fetch,
      stored: 'rt-live',
      deadUpstream: true
    })

    await broker.start()
    const route = broker.routeFor('gmail')!
    await fetch(route.url, { method: 'POST', headers: route.headers })

    // A wrong client secret is a configuration fault, not a dead grant: deleting
    // the token here would cost a full consent once the secret is corrected.
    expect(await refresh.read('gmail')).toBe('rt-live')
    await broker.stop()
  })
})

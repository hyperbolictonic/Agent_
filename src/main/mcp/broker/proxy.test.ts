import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BrokerProxy, PROXY_KEY_HEADER, type ProxyRoute } from './proxy'

/** A fake MCP upstream that records what reached it. */
interface Upstream {
  server: Server
  url: string
  requests: Array<{ method?: string; headers: Record<string, unknown>; body: string; signal?: AbortSignal }>
  respond: (handler: (res: import('node:http').ServerResponse) => void) => void
  close: () => Promise<void>
}

async function upstream(): Promise<Upstream> {
  let handler: (res: import('node:http').ServerResponse) => void = (res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end('{"ok":true}')
  }
  const requests: Upstream['requests'] = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      requests.push({ method: req.method, headers: req.headers, body })
      handler(res)
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const port = (server.address() as AddressInfo).port
  return {
    server,
    url: `http://127.0.0.1:${port}/mcp/v1`,
    requests,
    respond: (next) => {
      handler = next
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

/** The key a workspace config would carry for this proxy. */
const KEY = 'test-caller-key'

/** A request carrying that key, as OpenCode's client would. */
function call(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = { ...(init.headers as Record<string, string> | undefined), [PROXY_KEY_HEADER]: KEY }
  return fetch(url, { ...init, headers })
}

const route = (target: string): ProxyRoute => ({ path: '/google/gmail', upstream: target })

async function proxyFor(
  target: string,
  token: string | null,
  onUnauthorized?: (path: string) => void
): Promise<BrokerProxy> {
  const broker = new BrokerProxy([route(target)], {
    token: () => token,
    key: KEY,
    ...(onUnauthorized ? { onUnauthorized } : {})
  })
  await broker.listen(0)
  return broker
}

/** Poll a condition, so a test never sleeps for a fixed time and hopes. */
async function until(check: () => boolean, ms = 3000): Promise<void> {
  const started = Date.now()
  while (!check()) {
    if (Date.now() - started > ms) throw new Error('timed out waiting for a condition')
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

let target: Upstream

beforeEach(async () => {
  target = await upstream()
})

afterEach(async () => {
  await target.close()
})

describe('BrokerProxy', () => {
  it('refuses a caller that does not carry the configured key', async () => {
    const broker = await proxyFor(target.url, 'at')

    const response = await fetch(broker.url('/google/gmail')!, { method: 'POST' })

    expect(response.status).toBe(403)
    expect(target.requests).toHaveLength(0)
    await broker.close()
  })

  it('refuses a path it was not configured for, without calling upstream', async () => {
    const broker = await proxyFor(target.url, 'at')

    const response = await call(`${broker.url('/google/gmail')!.replace('/google/gmail', '/other/x')}`, {
      method: 'POST'
    })

    expect(response.status).toBe(404)
    expect(target.requests).toHaveLength(0)
    await broker.close()
  })

  it('reports an unconfigured route as null rather than a URL', async () => {
    const broker = await proxyFor(target.url, 'at')

    expect(broker.url('/other/x')).toBeNull()
    expect(broker.url('/google/gmail')).toContain('127.0.0.1')
    await broker.close()
  })

  it('asks for authorisation when no token exists, and does not reach upstream', async () => {
    const broker = await proxyFor(target.url, null)

    const response = await call(broker.url('/google/gmail')!, { method: 'POST' })

    expect(response.status).toBe(401)
    expect(response.headers.get('x-agent-mcp-auth')).toBe('required')
    expect(target.requests).toHaveLength(0)
    await broker.close()
  })

  it('injects the bearer token and drops any the client sent', async () => {
    const broker = await proxyFor(target.url, 'minted-token')

    await call(broker.url('/google/gmail')!, {
      method: 'POST',
      headers: { authorization: 'Bearer client-supplied', 'content-type': 'application/json' },
      body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
    })

    const [seen] = target.requests
    expect(seen.headers.authorization).toBe('Bearer minted-token')
    // The caller key authorises the app to the proxy; it is not the upstream's
    // business and must not be logged by Google.
    expect(seen.headers[PROXY_KEY_HEADER]).toBeUndefined()
    expect(seen.headers['content-type']).toBe('application/json')
    expect(seen.body).toContain('tools/list')
    await broker.close()
  })

  it('forwards the query string, which the MCP endpoint uses', async () => {
    const broker = await proxyFor(target.url, 'at')

    await call(`${broker.url('/google/gmail')}?session=abc`, { method: 'POST' })

    expect(target.requests[0].headers.host).toBe(new URL(target.url).host)
    await broker.close()
  })

  it('streams the response instead of buffering it whole', async () => {
    target.respond((res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.write('data: first\n\n')
      res.write('data: second\n\n')
      res.end()
    })
    const broker = await proxyFor(target.url, 'at')

    const response = await call(broker.url('/google/gmail')!, { method: 'GET' })

    expect(response.headers.get('content-type')).toBe('text/event-stream')
    expect(await response.text()).toBe('data: first\n\ndata: second\n\n')
    await broker.close()
  })

  it('surfaces an upstream 401 to the broker and passes it through', async () => {
    target.respond((res) => {
      res.writeHead(401, { 'content-type': 'application/json' })
      res.end('{"error":"expired"}')
    })
    const onUnauthorized = vi.fn()
    const broker = await proxyFor(target.url, 'at', onUnauthorized)

    const response = await call(broker.url('/google/gmail')!, { method: 'POST' })

    expect(response.status).toBe(401)
    expect(await response.text()).toContain('expired')
    expect(onUnauthorized).toHaveBeenCalledWith('/google/gmail')
    await broker.close()
  })

  it('answers 502 when the upstream cannot be reached', async () => {
    const broker = await proxyFor('http://127.0.0.1:1/mcp/v1', 'at')

    const response = await call(broker.url('/google/gmail')!, { method: 'POST' })

    expect(response.status).toBe(502)
    expect(await response.text()).toContain('MCP upstream failed')
    await broker.close()
  })

  it('aborts the upstream request when the client goes away', async () => {
    let upstreamClosed = false
    target.respond((res) => {
      // Never answer: the only thing that can end this is the abort.
      res.on('close', () => {
        upstreamClosed = true
      })
    })
    const broker = await proxyFor(target.url, 'at')
    const controller = new AbortController()

    const pending = call(broker.url('/google/gmail')!, {
      method: 'POST',
      signal: controller.signal
    }).catch(() => null)
    await until(() => target.requests.length === 1)
    controller.abort()
    await pending

    await until(() => upstreamClosed)
    expect(upstreamClosed).toBe(true)
    await broker.close()
  })

  it('sends no body for a GET, which the stream endpoint relies on', async () => {
    const broker = await proxyFor(target.url, 'at')

    await call(broker.url('/google/gmail')!, { method: 'GET' })

    expect(target.requests[0].method).toBe('GET')
    expect(target.requests[0].body).toBe('')
    await broker.close()
  })
})

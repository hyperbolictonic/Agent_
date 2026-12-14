import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { timingSafeEqual } from 'node:crypto'

/** A body larger than this is refused rather than buffered. */
const MAX_BODY_BYTES = 32 * 1024 * 1024

/** The header the workspace config carries, so only the app's own client reaches the proxy. */
export const PROXY_KEY_HEADER = 'x-agent-mcp-key'

/** A caller key that matches the one the config was written with. */
function keyMatches(provided: string | string[] | undefined, expected: string): boolean {
  if (typeof provided !== 'string') return false
  const left = Buffer.from(provided)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

/** Request headers that belong to one hop and must not be forwarded. */
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'authorization',
  PROXY_KEY_HEADER,
  'content-length'
])

/** Response headers a fetched body has already resolved for us. */
const NOT_COPIED_BACK = new Set([
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
  'keep-alive'
])

/** One server the proxy will forward, identified by the path in its URL. */
export interface ProxyRoute {
  /** Path the workspace config points at, such as `/google/gmail`. */
  path: string
  /** The real MCP endpoint this route forwards to. */
  upstream: string
}

/** What the proxy needs from the broker. */
export interface ProxyDeps {
  /**
   * The bearer token for a route, or null when it is not authorised. May be
   * asynchronous so the broker can refresh an expired token before use.
   */
  token: (path: string) => string | null | Promise<string | null>
  /**
   * The caller key written into the workspace config. Loopback alone does not
   * authorise a caller: any local process could otherwise spend the user's token.
   * The key also stops a browser page reaching the proxy cross-origin, since a
   * preflight carries no custom header. It is not a secret from anything that can
   * read the workspace's `opencode.json`, which is where it lives.
   */
  key: string
  /** Called when the upstream answered 401, so the broker can drop its token. */
  onUnauthorized?: (path: string) => void
  /** Injectable for a test. */
  fetch?: typeof fetch
}

/**
 * When to use: give OpenCode an authorised endpoint for a remote MCP server
 * without writing a token into any config. Requests are forwarded unchanged
 * except for the bearer header, and responses stream back rather than buffering,
 * because MCP over streamable HTTP uses SSE.
 */
export class BrokerProxy {
  private server: Server | null = null
  private port = 0

  constructor(
    private readonly routes: ProxyRoute[],
    private readonly deps: ProxyDeps
  ) {}

  /** Start listening on loopback; returns the port, which a caller may leave to the OS. */
  async listen(port = 0): Promise<number> {
    if (this.server) return this.port
    this.server = createServer((req, res) => void this.handle(req, res))
    await new Promise<void>((resolve, reject) => {
      this.server?.once('error', reject)
      this.server?.listen(port, '127.0.0.1', () => resolve())
    })
    const address = this.server.address()
    this.port = typeof address === 'object' && address ? address.port : port
    return this.port
  }

  /** Stop listening; in-flight requests are cut, which is acceptable at quit. */
  async close(): Promise<void> {
    if (!this.server) return
    const server = this.server
    this.server = null
    this.port = 0
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }

  /** The loopback URL for a configured route, or null when it is not one. */
  url(path: string): string | null {
    if (!this.port || !this.routes.some((route) => route.path === path)) return null
    return `http://127.0.0.1:${this.port}${path}`
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // Refuse before looking at the route: an unauthenticated caller learns
    // nothing about which servers exist.
    if (!keyMatches(req.headers[PROXY_KEY_HEADER], this.deps.key)) {
      this.reply(res, 403, { error: 'Caller is not authorised' })
      return
    }
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const route = this.routes.find((item) => item.path === url.pathname)
    if (!route) {
      this.reply(res, 404, { error: 'Unknown MCP route' })
      return
    }
    let token: string | null
    try {
      token = await this.deps.token(route.path)
    } catch {
      // A broker that throws is as unauthorised as one that answers null; the
      // request must still get a reply rather than hanging until it times out.
      token = null
    }
    if (!token) {
      // Distinct from an upstream 403: nothing was attempted, and a sign-in fixes it.
      res.setHeader('x-agent-mcp-auth', 'required')
      this.reply(res, 401, { error: 'This MCP server is not authorised' })
      return
    }

    const controller = new AbortController()
    // A client that goes away must not leave the upstream request running.
    res.on('close', () => controller.abort())

    let body: Buffer | undefined
    try {
      body = await readBody(req)
    } catch (error) {
      this.reply(res, 413, { error: (error as Error).message })
      return
    }

    try {
      const upstream = await (this.deps.fetch ?? fetch)(route.upstream + url.search, {
        method: req.method,
        headers: forwardHeaders(req, token),
        body: sendsBody(req.method) ? (body as BodyInit | undefined) : undefined,
        signal: controller.signal,
        redirect: 'manual'
      })

      if (upstream.status === 401) this.deps.onUnauthorized?.(route.path)
      res.writeHead(upstream.status, responseHeaders(upstream))
      if (!upstream.body) {
        res.end()
        return
      }
      await pipeline(Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]), res)
    } catch (error) {
      if (res.headersSent) {
        res.destroy()
        return
      }
      if (controller.signal.aborted) return
      this.reply(res, 502, { error: `MCP upstream failed: ${(error as Error).message}` })
    }
  }

  private reply(res: ServerResponse, status: number, body: object): void {
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body))
  }
}

/** Whether a method may carry a request body. */
function sendsBody(method: string | undefined): boolean {
  return method !== 'GET' && method !== 'HEAD'
}

/** Build the upstream request headers, adding the token and dropping our own. */
function forwardHeaders(req: IncomingMessage, token: string): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const [name, value] of Object.entries(req.headers)) {
    const key = name.toLowerCase()
    if (HOP_BY_HOP.has(key) || value === undefined) continue
    headers[key] = Array.isArray(value) ? value.join(', ') : value
  }
  headers.authorization = `Bearer ${token}`
  return headers
}

/** Copy the upstream headers a forwarded body still needs. */
function responseHeaders(upstream: Response): Record<string, string> {
  const headers: Record<string, string> = {}
  upstream.headers.forEach((value, name) => {
    if (!NOT_COPIED_BACK.has(name.toLowerCase())) headers[name] = value
  })
  return headers
}

/** Read a request body, refusing one too large to hold in memory. */
async function readBody(req: IncomingMessage): Promise<Buffer | undefined> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buffer = chunk as Buffer
    total += buffer.length
    if (total > MAX_BODY_BYTES) {
      throw new Error(`Request body over ${Math.round(MAX_BODY_BYTES / 1024 / 1024)} MB`)
    }
    chunks.push(buffer)
  }
  return chunks.length === 0 ? undefined : Buffer.concat(chunks)
}

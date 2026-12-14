import type { RefreshTokenStore } from './refresh-store'
import type { TokenCache } from './token-cache'
import { randomBytes } from 'node:crypto'
import { createState, openLoopback } from './loopback'
import { authorizeUrl, createPkce, exchangeCode, refreshTokens, TokenRequestError, type BrokerTokens } from './pkce'
import { BrokerProxy, PROXY_KEY_HEADER } from './proxy'

/** One server the broker will authorise and serve. */
export interface BrokerServer {
  /** Server name, as OpenCode knows it: `gmail`. */
  name: string
  /** Route the workspace config points at: `/google/gmail`. */
  path: string
  /** The real MCP endpoint. */
  upstream: string
  /** Scopes this server's token must carry. */
  scopes: string[]
}

/** What the broker needs from the app. */
export interface BrokerDeps {
  /** The public client ID, read when a flow needs it. */
  clientId: () => Promise<string>
  /**
   * Optional client secret. Some providers demand one at the token endpoint even
   * for an installed app, where PKCE is what actually proves the exchange. It is
   * never written to config: the app keeps it in the keychain and hands it here.
   */
  clientSecret?: () => Promise<string | null>
  /** Where the refresh token lives between runs. */
  refresh: Pick<RefreshTokenStore, 'has' | 'read' | 'write' | 'remove'>
  /** Where the access token lives, in memory only. */
  cache: TokenCache
  /** Open a consent page in the user's browser. */
  open: (url: string) => Promise<void>
  fetch?: typeof fetch
  now?: () => number
  /**
   * Fixed callback for a client that matches the redirect exactly, read per
   * sign-in so a config change applies without a restart.
   */
  callback?: () => Promise<{ port?: number; host?: string }>
  /** Proxy port; 0 lets the OS choose. */
  port?: number
  /**
   * The caller key the proxy requires. Passed in so it survives a restart;
   * omitted, one is minted for this run (tests, and any caller that does not
   * write a workspace config).
   */
  key?: string
}

/** Find a configured server by name, or null. */
function serverByName(servers: BrokerServer[], name: string): BrokerServer | null {
  return servers.find((item) => item.name === name) ?? null
}

/** Find a configured server by the route it is served on, or null. */
function serverByPath(servers: BrokerServer[], path: string): BrokerServer | null {
  return servers.find((item) => item.path === path) ?? null
}

/** The injectable HTTP pieces a token call uses, shared by both call sites. */
function requestDeps(deps: BrokerDeps): { fetch?: typeof fetch; now?: () => number } {
  return {
    ...(deps.fetch ? { fetch: deps.fetch } : {}),
    ...(deps.now ? { now: deps.now } : {})
  }
}

/** Keep a rotated refresh token; leave the stored one when none was issued. */
async function persistTokens(
  deps: BrokerDeps,
  name: string,
  tokens: BrokerTokens
): Promise<void> {
  if (tokens.refreshToken) await deps.refresh.write(name, tokens.refreshToken)
}

/**
 * When to use: own the OAuth and tokens for remote MCP servers, so OpenCode only
 * ever sees a loopback URL. Authorising stores a refresh token, serving a route
 * refreshes an expired access token silently, and nothing ever writes a token
 * into a workspace config.
 */
export class McpBroker {
  private readonly proxy: BrokerProxy
  private port = 0
  /** Caller key the workspace config carries, shared with the proxy. */
  private readonly key: string

  constructor(
    private readonly servers: BrokerServer[],
    private readonly deps: BrokerDeps
  ) {
    this.key = deps.key ?? randomBytes(32).toString('hex')
    this.proxy = new BrokerProxy(
      servers.map((server) => ({ path: server.path, upstream: server.upstream })),
      {
        token: (path) => this.tokenFor(path),
        key: this.key,
        onUnauthorized: (path) => this.forgetAccess(path)
      }
    )
  }

  /** Start the proxy and return the port its routes live on. */
  async start(): Promise<number> {
    this.port = await this.proxy.listen(this.deps.port ?? 0)
    return this.port
  }

  async stop(): Promise<void> {
    await this.proxy.close()
    this.port = 0
  }

  /** The loopback URL the workspace config should point at for a server. */
  urlFor(name: string): string | null {
    const server = this.servers.find((item) => item.name === name)
    return server ? this.proxy.url(server.path) : null
  }

  /** The URL and caller key a workspace config needs for a brokered server. */
  routeFor(name: string): { url: string; headers: Record<string, string> } | null {
    const url = this.urlFor(name)
    return url ? { url, headers: { [PROXY_KEY_HEADER]: this.key } } : null
  }

  /** Whether a server has a usable token, or a refresh token that can make one. */
  async isAuthorized(name: string): Promise<boolean> {
    if (!this.servers.some((item) => item.name === name)) return false
    if (!this.deps.cache.needsRefresh(name)) return true
    return this.deps.refresh.has(name)
  }

  /**
   * Run one consent flow for a server: loopback listener, browser, exchange, and
   * the refresh token kept. The listener uses an ephemeral port, so it cannot
   * collide with the port the OpenCode service holds.
   */
  async authorize(name: string): Promise<void> {
    const server = serverByName(this.servers, name)
    if (!server) throw new Error(`No brokered MCP server named "${name}"`)
    const clientId = await this.deps.clientId()
    const pkce = createPkce()
    const state = createState()
    const listener = await openLoopback(state, (await this.deps.callback?.()) ?? {})
    try {
      const url = authorizeUrl({
        clientId,
        redirectUri: listener.redirectUri,
        scopes: server.scopes,
        state,
        codeChallenge: pkce.challenge
      })
      await this.deps.open(url)
      const code = await listener.code
      const secret = (await this.deps.clientSecret?.()) ?? undefined
      const tokens = await exchangeCode(
        {
          clientId,
          code,
          verifier: pkce.verifier,
          redirectUri: listener.redirectUri,
          ...(secret ? { clientSecret: secret } : {})
        },
        requestDeps(this.deps)
      )
      await persistTokens(this.deps, name, tokens)
      this.deps.cache.set(name, tokens)
    } finally {
      await listener.close()
    }
  }

  /** For a route: a live token, a silently refreshed one, or null to re-authorise. */
  private async tokenFor(path: string): Promise<string | null> {
    const server = serverByPath(this.servers, path)
    if (!server) return null
    const live = this.deps.cache.usable(server.name)
    if (live) return live

    const stored = await this.deps.refresh.read(server.name)
    if (!stored) return null
    try {
      const secret = (await this.deps.clientSecret?.()) ?? undefined
      const tokens = await refreshTokens(
        {
          clientId: await this.deps.clientId(),
          refreshToken: stored,
          ...(secret ? { clientSecret: secret } : {})
        },
        requestDeps(this.deps)
      )
      await persistTokens(this.deps, server.name, tokens)
      this.deps.cache.set(server.name, tokens)
      return tokens.accessToken
    } catch (error) {
      // The access token is dead either way, but only a grant the provider
      // refused is worth forgetting: a timeout or an outage would otherwise cost
      // the user a fresh sign-in for a fault that fixed itself.
      this.deps.cache.clear(server.name)
      if (error instanceof TokenRequestError && error.definitive) {
        await this.deps.refresh.remove(server.name)
      }
      return null
    }
  }

  /** Drop an access token the upstream rejected, keeping the refresh token. */
  private forgetAccess(path: string): void {
    const server = serverByPath(this.servers, path)
    if (server) this.deps.cache.clear(server.name)
  }
}

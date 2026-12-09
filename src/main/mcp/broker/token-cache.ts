import type { BrokerTokens } from './pkce'

/** How long before expiry a token is treated as needing a refresh. */
const DEFAULT_SKEW_MS = 60_000

/**
 * When to use: hold the access tokens the broker has minted, one per server, and
 * decide when one must be refreshed before a tool call uses it. The token itself
 * is never written anywhere: this is memory only, by design.
 */
export class TokenCache {
  private readonly byServer = new Map<string, BrokerTokens>()

  constructor(
    private readonly skewMs: number = DEFAULT_SKEW_MS,
    private readonly now: () => number = Date.now
  ) {}

  /** The token for a server, or null when none was minted in this session. */
  get(server: string): BrokerTokens | null {
    return this.byServer.get(server) ?? null
  }

  set(server: string, tokens: BrokerTokens): void {
    this.byServer.set(server, tokens)
  }

  clear(server: string): void {
    this.byServer.delete(server)
  }

  /**
   * When to use: decide whether to refresh before using a token. A missing or
   * already-expired token needs one, and so does a token inside the skew, so a
   * call never starts with seconds left.
   */
  needsRefresh(server: string): boolean {
    const tokens = this.byServer.get(server)
    if (!tokens) return true
    return tokens.expiresAt - this.now() <= this.skewMs
  }

  /** A token that is still outside the skew, or null if it would expire mid-call. */
  usable(server: string): string | null {
    return this.needsRefresh(server) ? null : (this.byServer.get(server)?.accessToken ?? null)
  }
}

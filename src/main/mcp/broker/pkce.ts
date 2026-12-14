import { createHash, randomBytes } from 'node:crypto'

/** Google's authorization and token endpoints. */
export const GOOGLE_OAUTH = {
  authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token'
} as const

/** What one authorize round produces for a server. */
export interface BrokerTokens {
  accessToken: string
  /** Absent when the provider issued none; rotation then needs a fresh authorize. */
  refreshToken?: string
  /** Epoch ms after which the access token is no longer usable. */
  expiresAt: number
  scope?: string
}

/** A PKCE pair; the verifier never leaves this process. */
export interface PkcePair {
  verifier: string
  challenge: string
}

/** A request to build a consent page for one server. */
export interface AuthorizeInput {
  clientId: string
  redirectUri: string
  scopes: string[]
  state: string
  /** From `createPkce().challenge`, so the pair stays with its verifier. */
  codeChallenge: string
  /** Defaults to Google's endpoint. */
  authorizeEndpoint?: string
}

/** A code-for-token exchange, or a refresh, at the token endpoint. */
export interface ExchangeInput {
  clientId: string
  /** Optional: some providers demand it even for a public client, despite PKCE. */
  clientSecret?: string
  code: string
  verifier: string
  redirectUri: string
  tokenEndpoint?: string
}

/** Dependencies a caller can replace in a test. */
export interface TokenDeps {
  fetch?: typeof fetch
  now?: () => number
}

function base64url(bytes: Buffer): string {
  return bytes.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** When to use: make the verifier and its S256 challenge for one authorize. */
export function createPkce(): PkcePair {
  const verifier = base64url(randomBytes(32))
  return { verifier, challenge: challengeOf(verifier) }
}

/** When to use: derive the S256 challenge of a verifier, which PKCE requires. */
export function challengeOf(verifier: string): string {
  return base64url(createHash('sha256').update(verifier).digest())
}

/**
 * When to use: build the consent page for one server. `access_type=offline` and
 * `prompt=consent` are what make Google return a refresh token, without which
 * the broker could never rotate an hour later.
 */
export function authorizeUrl(input: AuthorizeInput): string {
  const url = new URL(input.authorizeEndpoint ?? GOOGLE_OAUTH.authorize)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', input.clientId)
  url.searchParams.set('redirect_uri', input.redirectUri)
  url.searchParams.set('scope', input.scopes.join(' '))
  url.searchParams.set('state', input.state)
  url.searchParams.set('code_challenge', input.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent')
  return url.toString()
}

/** How long a token has left, in ms, from an `expires_in` reply. */
function expiryOf(body: { expires_in?: number }, now: () => number): number {
  const seconds = typeof body.expires_in === 'number' && body.expires_in > 0 ? body.expires_in : 3600
  return now() + seconds * 1000
}

/** Read one token response, turning a provider error into a printable message. */
/** A token request the provider refused, carrying what it said about why. */
export class TokenRequestError extends Error {
  constructor(
    message: string,
    /** The provider's `error` code, such as `invalid_grant`. */
    readonly code?: string,
    /** The HTTP status, when the reply had one. */
    readonly status?: number
  ) {
    super(message)
    this.name = 'TokenRequestError'
  }

  /**
   * Whether the credential itself was refused, so keeping it would only fail
   * again. A refused client pair (`invalid_client`, 401) is a configuration
   * fault, not a dead grant: the refresh token is still valid once the secret is
   * fixed, so it does not count. Anything else - a timeout, a 5xx, a rate limit -
   * is transient and the stored token stays usable.
   */
  get definitive(): boolean {
    return this.code === 'invalid_grant' || this.code === 'unauthorized_client'
  }
}

async function readTokens(response: Response, now: () => number): Promise<BrokerTokens> {
  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string
    refresh_token?: string
    expires_in?: number
    scope?: string
    error?: string
    error_description?: string
  }
  if (!response.ok || !body.access_token) {
    const reason = body.error_description ?? body.error ?? `HTTP ${response.status}`
    throw new TokenRequestError(`Token request failed: ${reason}`, body.error, response.status)
  }
  return {
    accessToken: body.access_token,
    ...(body.refresh_token ? { refreshToken: body.refresh_token } : {}),
    expiresAt: expiryOf(body, now),
    ...(body.scope ? { scope: body.scope } : {})
  }
}

/** Post one form body to the token endpoint and read the reply. */
async function postToken(
  body: Record<string, string>,
  endpoint: string | undefined,
  request: typeof fetch,
  now: () => number
): Promise<BrokerTokens> {
  const response = await request(endpoint ?? GOOGLE_OAUTH.token, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body)
  })
  return readTokens(response, now)
}

/** When to use: turn the code from the loopback callback into tokens. */
export async function exchangeCode(
  input: ExchangeInput,
  deps: TokenDeps = {}
): Promise<BrokerTokens> {
  return postToken(
    {
      grant_type: 'authorization_code',
      code: input.code,
      client_id: input.clientId,
      redirect_uri: input.redirectUri,
      code_verifier: input.verifier,
      // Sent only when the client actually has one: a public client that does
      // not need a secret must not be sent an empty field.
      ...(input.clientSecret ? { client_secret: input.clientSecret } : {})
    },
    input.tokenEndpoint,
    deps.fetch ?? fetch,
    deps.now ?? Date.now
  )
}

/** When to use: trade a stored refresh token for a new access token. */
export async function refreshTokens(
  input: { clientId: string; clientSecret?: string; refreshToken: string; tokenEndpoint?: string },
  deps: TokenDeps = {}
): Promise<BrokerTokens> {
  const tokens = await postToken(
    {
      grant_type: 'refresh_token',
      refresh_token: input.refreshToken,
      client_id: input.clientId,
      ...(input.clientSecret ? { client_secret: input.clientSecret } : {})
    },
    input.tokenEndpoint,
    deps.fetch ?? fetch,
    deps.now ?? Date.now
  )
  // A refresh reply usually omits the refresh token, meaning "keep the one you have".
  return { ...tokens, refreshToken: tokens.refreshToken ?? input.refreshToken }
}

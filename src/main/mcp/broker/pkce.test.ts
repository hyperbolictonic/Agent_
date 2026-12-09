import { describe, expect, it, vi } from 'vitest'
import { authorizeUrl, challengeOf, createPkce, exchangeCode, refreshTokens } from './pkce'

const clientId = 'abc.apps.googleusercontent.com'
const redirectUri = 'http://127.0.0.1:19900/mcp/oauth/callback'

function tokenResponse(body: object, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 400,
    json: async () => body
  } as unknown as Response
}

describe('createPkce', () => {
  it('produces a base64url verifier of the length PKCE expects', () => {
    const { verifier } = createPkce()
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it('matches the RFC 7636 example, so the challenge is really S256', () => {
    // Verifier and challenge from RFC 7636, Appendix B.
    expect(challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
    )
  })

  it('challenges a fresh verifier differently every time', () => {
    expect(createPkce().verifier).not.toBe(createPkce().verifier)
  })
})

describe('authorizeUrl', () => {
  const url = (): URL =>
    new URL(
      authorizeUrl({
        clientId,
        redirectUri,
        scopes: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/drive.file'],
        state: 'state-1',
        codeChallenge: 'challenge-1'
      })
    )

  it('asks for a refresh token, which is what makes rotation possible later', () => {
    const params = url().searchParams
    expect(params.get('access_type')).toBe('offline')
    expect(params.get('prompt')).toBe('consent')
  })

  it('carries the code flow, scope and state the callback will be checked against', () => {
    const params = url().searchParams
    expect(params.get('response_type')).toBe('code')
    expect(params.get('client_id')).toBe(clientId)
    expect(params.get('redirect_uri')).toBe(redirectUri)
    expect(params.get('state')).toBe('state-1')
    expect(params.get('code_challenge_method')).toBe('S256')
    expect(params.get('code_challenge')).toBe('challenge-1')
    expect(params.get('scope')).toBe(
      'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/drive.file'
    )
  })

  it('points at Google unless an endpoint is given', () => {
    expect(url().origin).toBe('https://accounts.google.com')
  })
})

describe('exchangeCode', () => {
  it('sends the verifier with the code, which is what the public client relies on', async () => {
    const sent = vi.fn(async () =>
      tokenResponse({ access_token: 'at', refresh_token: 'rt', expires_in: 3600, scope: 's' })
    )

    const tokens = await exchangeCode(
      { clientId, code: 'code-1', verifier: 'verifier-1', redirectUri },
      { fetch: sent as unknown as typeof fetch, now: () => 1_000 }
    )

    const body = new URLSearchParams((sent.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('code')).toBe('code-1')
    expect(body.get('code_verifier')).toBe('verifier-1')
    expect(body.get('client_id')).toBe(clientId)
    expect(tokens.accessToken).toBe('at')
    expect(tokens.refreshToken).toBe('rt')
    expect(tokens.expiresAt).toBe(1_000 + 3_600_000)
  })

  it('turns a provider error into a message that names the cause', async () => {
    const sent = vi.fn(async () =>
      tokenResponse({ error: 'invalid_grant', error_description: 'Bad Request' }, false)
    )

    await expect(
      exchangeCode(
        { clientId, code: 'code', verifier: 'v', redirectUri },
        { fetch: sent as unknown as typeof fetch }
      )
    ).rejects.toThrow(/Bad Request/)
  })
})

describe('refreshTokens', () => {
  it('keeps the refresh token when the reply omits one', async () => {
    const sent = vi.fn(async () => tokenResponse({ access_token: 'new', expires_in: 3600 }))

    const tokens = await refreshTokens(
      { clientId, refreshToken: 'kept' },
      { fetch: sent as unknown as typeof fetch, now: () => 0 }
    )

    expect(tokens.accessToken).toBe('new')
    expect(tokens.refreshToken).toBe('kept')
  })

  it('adopts a rotated refresh token when the provider sends one', async () => {
    const sent = vi.fn(async () =>
      tokenResponse({ access_token: 'new', refresh_token: 'rotated', expires_in: 3600 })
    )

    const tokens = await refreshTokens(
      { clientId, refreshToken: 'old' },
      { fetch: sent as unknown as typeof fetch, now: () => 0 }
    )

    expect(tokens.refreshToken).toBe('rotated')
  })
})

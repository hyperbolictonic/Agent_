import { describe, expect, it } from 'vitest'
import { createState, openLoopback } from './loopback'

const hit = (redirectUri: string, query: string): Promise<Response> => fetch(`${redirectUri}${query}`)

describe('openLoopback', () => {
  it('binds an ephemeral loopback port and reports the redirect it expects', async () => {
    const listener = await openLoopback('state-1')

    expect(listener.port).toBeGreaterThan(0)
    // Google documents a loopback redirect with no path, so none is advertised.
    expect(listener.redirectUri).toBe(`http://127.0.0.1:${listener.port}`)
    await listener.close()
  })

  it('resolves with the code when the browser returns the same state', async () => {
    const listener = await openLoopback('state-1')

    const response = await hit(listener.redirectUri, '?code=abc&state=state-1')

    expect(response.status).toBe(200)
    expect(await listener.code).toBe('abc')
  })

  it('refuses a code carrying a different state, which a forged redirect would', async () => {
    const listener = await openLoopback('state-1')

    await hit(listener.redirectUri, '?code=abc&state=state-2')

    await expect(listener.code).rejects.toThrow(/different state/)
  })

  it('turns a provider error into a reason, not a silent timeout', async () => {
    const listener = await openLoopback('state-1')

    await hit(listener.redirectUri, '?error=access_denied&state=state-1')

    await expect(listener.code).rejects.toThrow(/access_denied/)
  })

  it('rejects a callback with no code at all', async () => {
    const listener = await openLoopback('state-1')

    await hit(listener.redirectUri, '?state=state-1')

    await expect(listener.code).rejects.toThrow(/no authorization code/)
  })

  it('times out rather than waiting forever', async () => {
    const listener = await openLoopback('state-1', { timeoutMs: 30 })

    await expect(listener.code).rejects.toThrow(/timed out/)
  })

  it('binds the port and host a Web client registered, exactly', async () => {
    const free = 19_876 + Math.floor(Math.random() * 900)
    const listener = await openLoopback('state-1', { port: free, host: 'localhost' })

    // The advertised string is what the provider matches, so it carries the host
    // the console was given rather than the interface the server binds on.
    expect(listener.redirectUri).toBe(`http://localhost:${free}`)
    expect(listener.port).toBe(free)
    await listener.close()
  })

  it('makes a fresh state each time, so two sign-ins cannot be confused', () => {
    expect(createState()).not.toBe(createState())
    expect(createState()).toMatch(/^[A-Za-z0-9_-]{22}$/)
  })
})

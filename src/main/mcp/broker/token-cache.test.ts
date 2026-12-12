import { describe, expect, it } from 'vitest'
import { TokenCache } from './token-cache'

const tokens = (expiresAt: number): { accessToken: string; expiresAt: number } => ({
  accessToken: 'at',
  expiresAt
})

describe('TokenCache', () => {
  it('keeps what it was given, per server', () => {
    const cache = new TokenCache(60_000, () => 0)
    cache.set('gmail', tokens(3_600_000))

    expect(cache.get('gmail')?.accessToken).toBe('at')
    expect(cache.get('drive')).toBeNull()
  })

  it('needs a refresh when nothing was minted yet', () => {
    expect(new TokenCache().needsRefresh('gmail')).toBe(true)
  })

  it('does not refresh a token that is far from expiry', () => {
    const cache = new TokenCache(60_000, () => 0)
    cache.set('gmail', tokens(3_600_000))

    expect(cache.needsRefresh('gmail')).toBe(false)
    expect(cache.usable('gmail')).toBe('at')
  })

  it('refreshes inside the skew, so a call never starts with seconds left', () => {
    const cache = new TokenCache(60_000, () => 0)
    cache.set('gmail', tokens(30_000))

    expect(cache.needsRefresh('gmail')).toBe(true)
    expect(cache.usable('gmail')).toBeNull()
  })

  it('refreshes an expired token that the clock has passed', () => {
    let now = 0
    const cache = new TokenCache(60_000, () => now)
    cache.set('gmail', tokens(3_600_000))
    now = 4_000_000

    expect(cache.needsRefresh('gmail')).toBe(true)
  })

  it('forgets a server on sign-out', () => {
    const cache = new TokenCache(60_000, () => 0)
    cache.set('gmail', tokens(3_600_000))
    cache.clear('gmail')

    expect(cache.get('gmail')).toBeNull()
    expect(cache.needsRefresh('gmail')).toBe(true)
  })
})

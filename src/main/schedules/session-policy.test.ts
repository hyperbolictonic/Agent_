import { describe, expect, it } from 'vitest'
import { startsFresh } from './session-policy'

const NOW = 1_700_000_000_000
const DAY = 24 * 60 * 60 * 1000

describe('startsFresh', () => {
  it('starts fresh on every run when rotation is zero', () => {
    expect(startsFresh({ sessionRotationDays: 0, sessionStartedAt: NOW }, NOW + 1)).toBe(true)
  })

  it('keeps the one session when rotation is null', () => {
    expect(startsFresh({ sessionRotationDays: null, sessionStartedAt: 0 }, NOW)).toBe(false)
  })

  it('rotates once the day window has elapsed', () => {
    expect(startsFresh({ sessionRotationDays: 1, sessionStartedAt: NOW - 2 * DAY }, NOW)).toBe(true)
  })

  it('keeps the session inside the day window', () => {
    expect(startsFresh({ sessionRotationDays: 1, sessionStartedAt: NOW - DAY / 2 }, NOW)).toBe(
      false
    )
  })

  it('does not rotate when there is no start time yet', () => {
    expect(startsFresh({ sessionRotationDays: 7, sessionStartedAt: null }, NOW)).toBe(false)
  })
})

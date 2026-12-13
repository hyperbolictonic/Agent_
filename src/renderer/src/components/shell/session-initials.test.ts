import { describe, expect, it } from 'vitest'
import { sessionInitials } from './session-initials'

describe('sessionInitials', () => {
  it('takes the first and last word of a titled conversation', () => {
    expect(sessionInitials('dgsg: describe capabilities')).toBe('DC')
  })

  it('gives one letter for a single word', () => {
    expect(sessionInitials('Planning')).toBe('P')
    expect(sessionInitials('refactor')).toBe('R')
  })

  it('still gives two initials for a very long title', () => {
    expect(sessionInitials('A very long conversation title that keeps going')).toBe('AG')
  })

  it('falls back to a question mark when there is no letter at all', () => {
    expect(sessionInitials('— -')).toBe('?')
    expect(sessionInitials('🎉🚀')).toBe('?')
    expect(sessionInitials('')).toBe('?')
  })

  it('uppercases mixed case and ignores punctuation before the first letter', () => {
    expect(sessionInitials('hello WORLD')).toBe('HW')
    expect(sessionInitials('"quoted" title')).toBe('QT')
    expect(sessionInitials('#123 ticket')).toBe('1T')
  })
})

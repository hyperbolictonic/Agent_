import { describe, expect, it } from 'vitest'
import { isHexColor, normalizeHexColor } from './color-value'

describe('hex colours', () => {
  it('accepts exactly # plus six hexadecimal digits', () => {
    expect(isHexColor('#12abef')).toBe(true)
    expect(isHexColor('#12ABEF')).toBe(true)
    expect(isHexColor('#000000')).toBe(true)
    expect(isHexColor(null)).toBe(false)
    expect(isHexColor(undefined)).toBe(false)
    expect(isHexColor('')).toBe(false)
    expect(isHexColor('#abc')).toBe(false)
    expect(isHexColor('#12abef0')).toBe(false)
    expect(isHexColor('12abef')).toBe(false)
    expect(isHexColor('#12abeg')).toBe(false)
  })

  it('normalises valid hex to lowercase and rejects everything else', () => {
    expect(normalizeHexColor('#12ABEF')).toBe('#12abef')
    expect(normalizeHexColor(' #12abef ')).toBeNull()
    expect(normalizeHexColor('#123')).toBeNull()
    expect(normalizeHexColor('var(--chart-1)')).toBeNull()
    expect(normalizeHexColor('chart-1')).toBeNull()
  })
})

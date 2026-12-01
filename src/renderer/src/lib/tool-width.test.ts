import { describe, expect, it } from 'vitest'
import { clampToolWidth, TOOL_WIDTH_DEFAULT, TOOL_WIDTH_MAX, TOOL_WIDTH_MIN } from './tool-width'

describe('tool width', () => {
  it('clamps below the minimum and above the maximum', () => {
    expect(clampToolWidth(10)).toBe(TOOL_WIDTH_MIN)
    expect(clampToolWidth(9999)).toBe(TOOL_WIDTH_MAX)
  })

  it('rounds to whole pixels and keeps the default unchanged', () => {
    expect(clampToolWidth(300.6)).toBe(301)
    expect(clampToolWidth(TOOL_WIDTH_DEFAULT)).toBe(TOOL_WIDTH_DEFAULT)
  })
})

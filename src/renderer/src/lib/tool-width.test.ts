import { describe, expect, it } from 'vitest'
import {
  clampToolWidth,
  TOOL_NAV_COLLAPSE_AT,
  TOOL_WIDTH_DEFAULT,
  TOOL_WIDTH_MAX,
  TOOL_WIDTH_MIN,
  toolWidthWithNav
} from './tool-width'

describe('tool width', () => {
  it('clamps below the minimum and above the maximum', () => {
    expect(clampToolWidth(10)).toBe(TOOL_WIDTH_MIN)
    expect(clampToolWidth(9999)).toBe(TOOL_WIDTH_MAX)
  })

  it('rounds to whole pixels and keeps the default unchanged', () => {
    expect(clampToolWidth(300.6)).toBe(301)
    expect(clampToolWidth(TOOL_WIDTH_DEFAULT)).toBe(TOOL_WIDTH_DEFAULT)
  })

  it('leaves plenty of room for a file viewer beyond the old ceiling', () => {
    expect(TOOL_WIDTH_MAX).toBeGreaterThan(640)
  })
})

describe('tool width with the navigation column', () => {
  it('pushes a wide tools column back to the threshold', () => {
    expect(toolWidthWithNav(TOOL_WIDTH_MAX)).toBe(TOOL_NAV_COLLAPSE_AT)
  })

  it('leaves a narrow tools column where it is', () => {
    expect(toolWidthWithNav(TOOL_WIDTH_MIN)).toBe(TOOL_WIDTH_MIN)
  })

  it('keeps the threshold below the maximum and above the minimum', () => {
    expect(TOOL_NAV_COLLAPSE_AT).toBeGreaterThan(TOOL_WIDTH_MIN)
    expect(TOOL_NAV_COLLAPSE_AT).toBeLessThan(TOOL_WIDTH_MAX)
  })
})

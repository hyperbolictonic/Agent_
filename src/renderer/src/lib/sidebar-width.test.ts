import { describe, expect, it } from 'vitest'
import {
  clampSidebarWidth,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN
} from './sidebar-width'

describe('sidebar width', () => {
  it('clamps below the minimum and above the maximum', () => {
    expect(clampSidebarWidth(10)).toBe(SIDEBAR_WIDTH_MIN)
    expect(clampSidebarWidth(9999)).toBe(SIDEBAR_WIDTH_MAX)
  })

  it('rounds to whole pixels and keeps the default unchanged', () => {
    expect(clampSidebarWidth(300.6)).toBe(301)
    expect(clampSidebarWidth(SIDEBAR_WIDTH_DEFAULT)).toBe(SIDEBAR_WIDTH_DEFAULT)
  })
})

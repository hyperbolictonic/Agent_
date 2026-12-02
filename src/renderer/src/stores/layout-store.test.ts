import { beforeEach, describe, expect, it } from 'vitest'
import { TOOL_NAV_COLLAPSE_AT, TOOL_WIDTH_MAX, TOOL_WIDTH_MIN } from '../lib/tool-width'
import { useLayoutStore } from './layout-store'

function reset(width = TOOL_WIDTH_MIN, sidebarOpen = true): void {
  useLayoutStore.setState({ toolWidth: width, sidebarOpen, toolOpen: true, columnResizing: false })
}

describe('tools column and navigation column', () => {
  beforeEach(() => reset())

  it('closes the navigation column when the tools column grows past the threshold', () => {
    useLayoutStore.getState().setToolWidth(TOOL_NAV_COLLAPSE_AT + 60)
    expect(useLayoutStore.getState().toolWidth).toBe(TOOL_NAV_COLLAPSE_AT + 60)
    expect(useLayoutStore.getState().sidebarOpen).toBe(false)
  })

  it('leaves the navigation column alone below the threshold', () => {
    useLayoutStore.getState().setToolWidth(TOOL_NAV_COLLAPSE_AT - 40)
    expect(useLayoutStore.getState().sidebarOpen).toBe(true)
  })

  it('pushes a wide tools column back when the navigation column reopens', () => {
    reset(TOOL_WIDTH_MAX, false)
    useLayoutStore.getState().setSidebarOpen(true)
    expect(useLayoutStore.getState().sidebarOpen).toBe(true)
    expect(useLayoutStore.getState().toolWidth).toBe(TOOL_NAV_COLLAPSE_AT)
  })

  it('keeps the tools width while the navigation column is open and narrow', () => {
    useLayoutStore.getState().setToolWidth(TOOL_NAV_COLLAPSE_AT)
    expect(useLayoutStore.getState().sidebarOpen).toBe(true)
    expect(useLayoutStore.getState().toolWidth).toBe(TOOL_NAV_COLLAPSE_AT)
  })
})

import { create } from 'zustand'
import { clampSidebarWidth, SIDEBAR_WIDTH_DEFAULT } from '../lib/sidebar-width'
import {
  clampToolWidth,
  TOOL_NAV_COLLAPSE_AT,
  TOOL_WIDTH_DEFAULT,
  toolWidthWithNav
} from '../lib/tool-width'

const SIDEBAR_WIDTH_KEY = 'agent.sidebar-width'
const SIDEBAR_OPEN_KEY = 'agent.sidebar-open'
const TOOL_WIDTH_KEY = 'agent.tool-width'
const TOOL_OPEN_KEY = 'agent.tool-open'
const TERMINAL_CWD_KEY = 'agent.terminal-cwd'
const EXPLORER_SPLIT_KEY = 'agent.explorer-split'
/** The share of the stacked explorer given to the tree, in percent. */
const EXPLORER_SPLIT_DEFAULT = 60

/** Keep both halves of the stacked explorer usable. */
function clampExplorerSplit(percent: number): number {
  return Math.min(80, Math.max(25, percent))
}

interface LayoutState {
  sidebarWidth: number
  sidebarOpen: boolean
  toolWidth: number
  toolOpen: boolean
  /** True while either column edge is being dragged, which suppresses easing. */
  columnResizing: boolean
  /** The tree's share of the stacked explorer height, in percent. */
  explorerSplit: number
  /** Whether terminal bars show the working directory. */
  terminalShowCwd: boolean

  setSidebarWidth(width: number): void
  setSidebarOpen(open: boolean): void
  setToolWidth(width: number): void
  setToolOpen(open: boolean): void
  setColumnResizing(resizing: boolean): void
  setExplorerSplit(percent: number): void
  setTerminalShowCwd(show: boolean): void
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function readNumber(key: string): number | null {
  try {
    const stored = Number(storage()?.getItem(key))
    return Number.isFinite(stored) && stored > 0 ? stored : null
  } catch {
    return null
  }
}

function readFlag(key: string, fallback = true): boolean {
  try {
    const stored = storage()?.getItem(key)
    return stored === null || stored === undefined ? fallback : stored !== 'false'
  } catch {
    return fallback
  }
}

function write(key: string, value: string): void {
  try {
    storage()?.setItem(key, value)
  } catch {
    // The value still applies for this run.
  }
}

/**
 * Read the persisted layout once, before the first render. Reading later would
 * animate the columns from their defaults into place on every launch.
 */
function readInitial(): Pick<
  LayoutState,
  'sidebarWidth' | 'sidebarOpen' | 'toolWidth' | 'toolOpen' | 'explorerSplit' | 'terminalShowCwd'
> {
  const sidebar = readNumber(SIDEBAR_WIDTH_KEY)
  const tool = readNumber(TOOL_WIDTH_KEY)
  const sidebarOpen = readFlag(SIDEBAR_OPEN_KEY)
  const toolWidth = tool ? clampToolWidth(tool) : TOOL_WIDTH_DEFAULT
  const split = readNumber(EXPLORER_SPLIT_KEY)
  return {
    sidebarWidth: sidebar ? clampSidebarWidth(sidebar) : SIDEBAR_WIDTH_DEFAULT,
    sidebarOpen,
    // A wide tools column and an open navigation column cannot both stand.
    toolWidth: sidebarOpen ? toolWidthWithNav(toolWidth) : toolWidth,
    toolOpen: readFlag(TOOL_OPEN_KEY),
    explorerSplit: split ? clampExplorerSplit(split) : EXPLORER_SPLIT_DEFAULT,
    terminalShowCwd: readFlag(TERMINAL_CWD_KEY, false)
  }
}

const pendingWrites = new Map<string, ReturnType<typeof setTimeout>>()

/** Widths change on every pointer move; persist the last value after the drag. */
function scheduleWrite(key: string, value: string): void {
  const pending = pendingWrites.get(key)
  if (pending) clearTimeout(pending)
  pendingWrites.set(
    key,
    setTimeout(() => {
      pendingWrites.delete(key)
      write(key, value)
    }, 150)
  )
}

/** Layout preferences that outlive a session but are not app data. */
export const useLayoutStore = create<LayoutState>()((set, get) => ({
  ...readInitial(),
  columnResizing: false,

  setSidebarWidth(width) {
    const next = clampSidebarWidth(width)
    if (get().sidebarWidth === next) return
    set({ sidebarWidth: next })
    scheduleWrite(SIDEBAR_WIDTH_KEY, String(next))
  },

  setSidebarOpen(open) {
    const state = get()
    if (state.sidebarOpen === open) return
    // Reopening the navigation column pushes a wide tools column back to the
    // width where all three columns still fit.
    const toolWidth = open ? toolWidthWithNav(state.toolWidth) : state.toolWidth
    set({ sidebarOpen: open, toolWidth })
    write(SIDEBAR_OPEN_KEY, String(open))
    if (toolWidth !== state.toolWidth) scheduleWrite(TOOL_WIDTH_KEY, String(toolWidth))
  },

  setToolWidth(width) {
    const next = clampToolWidth(width)
    const state = get()
    if (state.toolWidth === next) return
    // Growing past the threshold hands the tools column the navigation
    // column's space; the navigation column eases shut and stays shut when the
    // width comes back down, so it never flickers mid-drag.
    const collapseNav = next > TOOL_NAV_COLLAPSE_AT && state.sidebarOpen
    set(collapseNav ? { toolWidth: next, sidebarOpen: false } : { toolWidth: next })
    scheduleWrite(TOOL_WIDTH_KEY, String(next))
    if (collapseNav) write(SIDEBAR_OPEN_KEY, 'false')
  },

  setToolOpen(open) {
    if (get().toolOpen === open) return
    set({ toolOpen: open })
    write(TOOL_OPEN_KEY, String(open))
  },

  setColumnResizing(resizing) {
    set({ columnResizing: resizing })
  },

  setExplorerSplit(percent) {
    const next = clampExplorerSplit(percent)
    if (get().explorerSplit === next) return
    set({ explorerSplit: next })
    scheduleWrite(EXPLORER_SPLIT_KEY, String(next))
  },

  setTerminalShowCwd(show) {
    if (get().terminalShowCwd === show) return
    set({ terminalShowCwd: show })
    write(TERMINAL_CWD_KEY, String(show))
  }
}))

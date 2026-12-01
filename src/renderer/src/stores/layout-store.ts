import { create } from 'zustand'
import { clampSidebarWidth, SIDEBAR_WIDTH_DEFAULT } from '../lib/sidebar-width'
import { clampToolWidth, TOOL_WIDTH_DEFAULT } from '../lib/tool-width'

const SIDEBAR_WIDTH_KEY = 'agent.sidebar-width'
const SIDEBAR_OPEN_KEY = 'agent.sidebar-open'
const TOOL_WIDTH_KEY = 'agent.tool-width'
const TOOL_OPEN_KEY = 'agent.tool-open'

interface LayoutState {
  sidebarWidth: number
  sidebarOpen: boolean
  toolWidth: number
  toolOpen: boolean
  /** True while either column edge is being dragged, which suppresses easing. */
  columnResizing: boolean

  setSidebarWidth(width: number): void
  setSidebarOpen(open: boolean): void
  setToolWidth(width: number): void
  setToolOpen(open: boolean): void
  setColumnResizing(resizing: boolean): void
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

function readFlag(key: string): boolean {
  try {
    return storage()?.getItem(key) !== 'false'
  } catch {
    return true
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
  'sidebarWidth' | 'sidebarOpen' | 'toolWidth' | 'toolOpen'
> {
  const sidebar = readNumber(SIDEBAR_WIDTH_KEY)
  const tool = readNumber(TOOL_WIDTH_KEY)
  return {
    sidebarWidth: sidebar ? clampSidebarWidth(sidebar) : SIDEBAR_WIDTH_DEFAULT,
    sidebarOpen: readFlag(SIDEBAR_OPEN_KEY),
    toolWidth: tool ? clampToolWidth(tool) : TOOL_WIDTH_DEFAULT,
    toolOpen: readFlag(TOOL_OPEN_KEY)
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
    if (get().sidebarOpen === open) return
    set({ sidebarOpen: open })
    write(SIDEBAR_OPEN_KEY, String(open))
  },

  setToolWidth(width) {
    const next = clampToolWidth(width)
    if (get().toolWidth === next) return
    set({ toolWidth: next })
    scheduleWrite(TOOL_WIDTH_KEY, String(next))
  },

  setToolOpen(open) {
    if (get().toolOpen === open) return
    set({ toolOpen: open })
    write(TOOL_OPEN_KEY, String(open))
  },

  setColumnResizing(resizing) {
    set({ columnResizing: resizing })
  }
}))

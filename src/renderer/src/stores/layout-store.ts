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
  sidebarResizing: boolean
  toolWidth: number
  toolOpen: boolean

  loadLayout(): void
  setSidebarWidth(width: number): void
  setSidebarOpen(open: boolean): void
  setSidebarResizing(resizing: boolean): void
  setToolWidth(width: number): void
  setToolOpen(open: boolean): void
}

function readNumber(key: string): number | null {
  try {
    const stored = Number(window.localStorage.getItem(key))
    return Number.isFinite(stored) && stored > 0 ? stored : null
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // The value still applies for this run.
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
  sidebarWidth: SIDEBAR_WIDTH_DEFAULT,
  sidebarOpen: true,
  sidebarResizing: false,
  toolWidth: TOOL_WIDTH_DEFAULT,
  toolOpen: true,

  loadLayout() {
    const sidebar = readNumber(SIDEBAR_WIDTH_KEY)
    const tool = readNumber(TOOL_WIDTH_KEY)
    let sidebarOpen = true
    let toolOpen = true
    try {
      sidebarOpen = window.localStorage.getItem(SIDEBAR_OPEN_KEY) !== 'false'
      toolOpen = window.localStorage.getItem(TOOL_OPEN_KEY) !== 'false'
    } catch {
      // Default to both columns open.
    }
    set({
      sidebarWidth: sidebar ? clampSidebarWidth(sidebar) : SIDEBAR_WIDTH_DEFAULT,
      sidebarOpen,
      toolWidth: tool ? clampToolWidth(tool) : TOOL_WIDTH_DEFAULT,
      toolOpen
    })
  },

  setSidebarWidth(width) {
    const next = clampSidebarWidth(width)
    if (get().sidebarWidth === next) return
    set({ sidebarWidth: next })
    scheduleWrite(SIDEBAR_WIDTH_KEY, String(next))
  },

  setSidebarOpen(open) {
    set({ sidebarOpen: open })
    write(SIDEBAR_OPEN_KEY, String(open))
  },

  setSidebarResizing(resizing) {
    set({ sidebarResizing: resizing })
  },

  setToolWidth(width) {
    const next = clampToolWidth(width)
    if (get().toolWidth === next) return
    set({ toolWidth: next })
    scheduleWrite(TOOL_WIDTH_KEY, String(next))
  },

  setToolOpen(open) {
    set({ toolOpen: open })
    write(TOOL_OPEN_KEY, String(open))
  }
}))

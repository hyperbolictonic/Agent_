import { create } from 'zustand'
import { clampSidebarWidth, SIDEBAR_WIDTH_DEFAULT } from '../lib/sidebar-width'

const SIDEBAR_WIDTH_KEY = 'agent.sidebar-width'

interface LayoutState {
  sidebarWidth: number
  sidebarResizing: boolean

  loadSidebarWidth(): void
  setSidebarWidth(width: number): void
  setSidebarResizing(resizing: boolean): void
}

/** Layout preferences that outlive a session but are not app data. */
export const useLayoutStore = create<LayoutState>()((set, get) => ({
  sidebarWidth: SIDEBAR_WIDTH_DEFAULT,
  sidebarResizing: false,

  loadSidebarWidth() {
    try {
      const stored = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY))
      if (Number.isFinite(stored) && stored > 0) {
        set({ sidebarWidth: clampSidebarWidth(stored) })
      }
    } catch {
      // Local storage is optional; the default width still works.
    }
  },

  setSidebarWidth(width) {
    const next = clampSidebarWidth(width)
    if (get().sidebarWidth === next) return
    set({ sidebarWidth: next })
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(next))
    } catch {
      // The width still applies for this run.
    }
  },

  setSidebarResizing(resizing) {
    set({ sidebarResizing: resizing })
  }
}))

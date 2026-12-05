import { create } from 'zustand'

interface ToolboxUiState {
  /** Shared create-dialog state: the sidebar entry opens the page's dialog. */
  createOpen: boolean
  setCreateOpen(open: boolean): void
}

/**
 * The one piece of Toolbox state the sidebar and the page both need. Tool data
 * stays in `useToolbox`, because only the page renders or mutates it.
 */
export const useToolboxStore = create<ToolboxUiState>()((set) => ({
  createOpen: false,
  setCreateOpen: (createOpen) => set({ createOpen })
}))

import { create } from 'zustand'

/** Whether the workspace has any non-archived tool a schedule could run. */
interface ToolPresenceState {
  /** Non-archived tool count, or null before the first successful load. */
  toolCount: number | null
  /** Loads the list; concurrent callers share the one request. */
  load(): Promise<void>
}

/** The request in flight, shared by every entry point that mounts at once. */
let pending: Promise<void> | null = null

/**
 * How much the schedule entry points need from the toolbox: whether a tool
 * schedule could be created at all. The list itself stays with the Toolbox.
 */
export const useToolPresenceStore = create<ToolPresenceState>()((set) => ({
  toolCount: null,
  load: () => {
    pending ??= window.api
      .listTools()
      .then((tools) => set({ toolCount: tools.length }))
      .catch(() => {
        // Keep the last known count: a failed list must not block creation.
      })
      .finally(() => {
        pending = null
      })
    return pending
  }
}))

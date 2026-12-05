import { create } from 'zustand'
import { label } from '../../../shared/labels'
import type { ToolRunResult } from '../../../shared/tool-types'
import { safeErrorMessage } from '../components/toolbox/toolbox-form'

/** One tool's run panel state: the in-flight guard and the latest two results. */
export interface ToolRunState {
  pending: boolean
  results: ToolRunResult[]
  error: string | null
}

interface ToolboxRunStore {
  /** Per-tool run state; the page reads it through `useToolRuns`. */
  runs: Record<string, ToolRunState>
  /** Tell the store which tool is showing; clears the tool that was left. */
  select(id: string | null): void
  /** Start a run unless that tool already has one in flight. */
  run(id: string, input: unknown): Promise<void>
}

const EMPTY_RUN: ToolRunState = { pending: false, results: [], error: null }

// Module scope, so they outlive the Toolbox page unmounting. The in-flight set
// is the synchronous guard; `current` decides whether a late result is shown
// and `lastSelected` remembers the tool to clear when the user moves on.
const inFlight = new Set<string>()
let current: string | null = null
let lastSelected: string | null = null

/** Drop a tool's results and error, leaving its pending flag untouched. */
function cleared(runs: Record<string, ToolRunState>, id: string): Record<string, ToolRunState> {
  const state = runs[id]
  if (!state || (state.results.length === 0 && state.error === null)) return runs
  return { ...runs, [id]: { ...state, results: [], error: null } }
}

/** Fold a settled run in; a tool that is not showing only loses its pending flag. */
function settled(
  runs: Record<string, ToolRunState>,
  id: string,
  apply: (state: ToolRunState) => ToolRunState
): Record<string, ToolRunState> {
  const state = runs[id] ?? EMPTY_RUN
  return { ...runs, [id]: current === id ? apply(state) : { ...state, pending: false } }
}

/**
 * Run state for the Toolbox, owned outside React so a slow run keeps its guard
 * and its results across a page unmount. One tool's results at a time.
 */
export const useToolboxRunStore = create<ToolboxRunStore>()((set) => ({
  runs: {},

  select(id) {
    current = id
    if (id === null) return
    // Moving between two tools clears the one that was left; selecting null
    // (Back) clears nothing, so returning to the same tool keeps its results.
    if (lastSelected !== null && lastSelected !== id) {
      const left = lastSelected
      set((state) => ({ runs: cleared(state.runs, left) }))
    }
    lastSelected = id
  },

  async run(id, input) {
    if (inFlight.has(id)) return
    inFlight.add(id)
    set((state) => ({
      runs: {
        ...state.runs,
        [id]: { ...(state.runs[id] ?? EMPTY_RUN), pending: true, error: null }
      }
    }))
    try {
      const result = await window.api.runTool({ id, input })
      set((state) => ({
        runs: settled(state.runs, id, (state) => ({
          pending: false,
          results: [result, ...state.results].slice(0, 2),
          error: null
        }))
      }))
    } catch (failure) {
      set((state) => ({
        runs: settled(state.runs, id, (state) => ({
          ...state,
          pending: false,
          error: `${label('toolbox.runError')} ${safeErrorMessage(failure)}`
        }))
      }))
    } finally {
      inFlight.delete(id)
    }
  }
}))

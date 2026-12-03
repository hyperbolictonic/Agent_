import type { TerminalTabInfo } from '../../../../shared/terminal'
import {
  MAX_PANES,
  activeTab,
  addPane,
  addTab,
  closePane,
  moveTab,
  paneOf,
  removeTab,
  type PaneLayout,
  type PaneState
} from './terminal-panes'

/** The visible tabs, panes, and selection for one workspace. */
export interface TabState {
  tabs: TerminalTabInfo[]
  panes: PaneState[]
  focusedPaneID: string | null
  /** The focused pane's tab: the shared strip's selection. */
  activeID: string | null
  /** The tab whose shell may take focus; cleared once another tab is picked. */
  focusID: string | null
  /** Who had focus when that tab was requested; null means "capture at mount". */
  focusOrigin: HTMLElement | null
  ready: boolean
  error: string | null
}

/** Every change a terminal workspace can make to its tabs and panes. */
export type TabAction =
  | {
      type: 'loaded'
      tabs: TerminalTabInfo[]
      layout: PaneLayout
      origin: HTMLElement | null
    }
  | { type: 'failed'; message: string }
  | { type: 'select'; id: string }
  | { type: 'created'; tab: TerminalTabInfo; origin: HTMLElement | null }
  | { type: 'split'; tab: TerminalTabInfo; origin: HTMLElement | null }
  | { type: 'closed'; id: string }
  | { type: 'focusPane'; id: string }
  | { type: 'moved'; id: string; paneID: string }
  | { type: 'closePane'; id: string }
  | { type: 'renamed'; id: string; title: string }
  | { type: 'renameFailed'; id: string; title: string; previous: string; message: string }
  | { type: 'exited'; id: string; exitCode: number }

/** The state before a workspace's tabs and panes have loaded. */
export const EMPTY_TABS: TabState = {
  tabs: [],
  panes: [{ id: 'pane-empty', tabs: [], activeID: null }],
  focusedPaneID: 'pane-empty',
  activeID: null,
  focusID: null,
  focusOrigin: null,
  ready: false,
  error: null
}

function loaded(state: TabState, action: Extract<TabAction, { type: 'loaded' }>): TabState {
  const active = activeTab(action.layout.panes, action.layout.focusedPaneID)
  return {
    ...state,
    tabs: action.tabs,
    panes: action.layout.panes,
    focusedPaneID: action.layout.focusedPaneID,
    activeID: active,
    focusID: active,
    focusOrigin: action.origin,
    ready: true,
    error: null
  }
}

function added(
  state: TabState,
  tab: TerminalTabInfo,
  origin: HTMLElement | null,
  split: boolean
): TabState {
  const maySplit = split && state.panes.length < MAX_PANES
  const panes = maySplit
    ? addPane(state.panes, tab.id)
    : addTab(state.panes, state.focusedPaneID, tab.id)
  const focusedPaneID = maySplit ? (panes.at(-1)?.id ?? state.focusedPaneID) : state.focusedPaneID
  return {
    ...state,
    tabs: state.tabs.some((item) => item.id === tab.id) ? state.tabs : [...state.tabs, tab],
    panes,
    focusedPaneID,
    activeID: tab.id,
    focusID: tab.id,
    focusOrigin: origin,
    error: null
  }
}

function selected(state: TabState, id: string): TabState {
  const pane = paneOf(state.panes, id)
  const panes = pane
    ? state.panes.map((item) => (item.id === pane.id ? { ...item, activeID: id } : item))
    : addTab(state.panes, state.focusedPaneID, id)
  const focusedPaneID = pane?.id ?? state.focusedPaneID ?? panes[0]?.id ?? null
  return {
    ...state,
    panes,
    focusedPaneID,
    activeID: id,
    focusID: null,
    focusOrigin: null,
    error: null
  }
}

function closed(state: TabState, id: string): TabState {
  const result = removeTab(state.panes, id)
  let focusedPaneID = state.focusedPaneID
  if (result.removedIndex >= 0) {
    const next =
      result.panes[Math.min(result.removedIndex, result.panes.length - 1)] ?? result.panes[0]
    focusedPaneID = next?.id ?? null
  }
  return {
    ...state,
    tabs: state.tabs.filter((tab) => tab.id !== id),
    panes: result.panes,
    focusedPaneID,
    activeID: activeTab(result.panes, focusedPaneID),
    focusID: null,
    focusOrigin: null
  }
}

function focused(state: TabState, id: string): TabState {
  const pane = state.panes.find((item) => item.id === id)
  if (!pane) return state
  return {
    ...state,
    focusedPaneID: pane.id,
    activeID: pane.activeID ?? pane.tabs[0] ?? null,
    focusID: null,
    focusOrigin: null
  }
}

function moved(state: TabState, id: string, paneID: string): TabState {
  const panes = moveTab(state.panes, id, paneID)
  if (!panes.some((pane) => pane.id === paneID)) return state
  return {
    ...state,
    panes,
    focusedPaneID: paneID,
    activeID: id,
    focusID: null,
    focusOrigin: null
  }
}

function folded(state: TabState, paneID: string): TabState {
  const result = closePane(state.panes, paneID)
  if (!result.targetID) return state
  return {
    ...state,
    panes: result.panes,
    focusedPaneID: result.targetID,
    activeID: activeTab(result.panes, result.targetID),
    focusID: null,
    focusOrigin: null
  }
}

function renameFailed(
  state: TabState,
  action: Extract<TabAction, { type: 'renameFailed' }>
): TabState {
  return {
    ...state,
    error: action.message,
    tabs: state.tabs.map((tab) =>
      tab.id === action.id && tab.title === action.title ? { ...tab, title: action.previous } : tab
    )
  }
}

/** Sequential updates: two closes in one tick must not resurrect each other. */
export function reduceTabs(state: TabState, action: TabAction): TabState {
  switch (action.type) {
    case 'loaded':
      return loaded(state, action)
    case 'created':
      return added(state, action.tab, action.origin, false)
    case 'split':
      return added(state, action.tab, action.origin, true)
    case 'select':
      return selected(state, action.id)
    case 'closed':
      return closed(state, action.id)
    case 'focusPane':
      return focused(state, action.id)
    case 'moved':
      return moved(state, action.id, action.paneID)
    case 'closePane':
      return folded(state, action.id)
    case 'renameFailed':
      return renameFailed(state, action)
    case 'failed':
      return { ...state, ready: true, error: action.message }
    case 'renamed':
      return {
        ...state,
        error: null,
        tabs: state.tabs.map((tab) =>
          tab.id === action.id ? { ...tab, title: action.title } : tab
        )
      }
    case 'exited':
      return {
        ...state,
        tabs: state.tabs.map((tab) =>
          tab.id === action.id ? { ...tab, exited: true, exitCode: action.exitCode } : tab
        )
      }
  }
}

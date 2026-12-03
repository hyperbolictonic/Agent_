import type { TerminalTabInfo } from '../../../../shared/terminal'

/** The visible tabs and selection for one workspace. */
export interface TabState {
  tabs: TerminalTabInfo[]
  activeID: string | null
  /** The tab whose shell may take focus; cleared once another tab is picked. */
  focusID: string | null
  /** Who had focus when that tab was requested; null means "capture at mount". */
  focusOrigin: HTMLElement | null
  ready: boolean
  error: string | null
}

/** Every change a terminal pane can make to its tab list. */
export type TabAction =
  | {
      type: 'loaded'
      tabs: TerminalTabInfo[]
      activeID: string | null
      origin: HTMLElement | null
    }
  | { type: 'failed'; message: string }
  | { type: 'select'; id: string }
  | { type: 'created'; tab: TerminalTabInfo; origin: HTMLElement | null }
  | { type: 'closed'; id: string }
  | { type: 'renamed'; id: string; title: string }
  | { type: 'renameFailed'; id: string; title: string; previous: string; message: string }
  | { type: 'exited'; id: string; exitCode: number }

/** The starting point before a workspace's tabs have loaded. */
export const EMPTY_TABS: TabState = {
  tabs: [],
  activeID: null,
  focusID: null,
  focusOrigin: null,
  ready: false,
  error: null
}

function loaded(action: Extract<TabAction, { type: 'loaded' }>): TabState {
  return {
    tabs: action.tabs,
    activeID: action.activeID,
    focusID: action.activeID,
    focusOrigin: action.origin,
    ready: true,
    error: null
  }
}

function created(state: TabState, action: Extract<TabAction, { type: 'created' }>): TabState {
  const known = state.tabs.some((tab) => tab.id === action.tab.id)
  return {
    ...state,
    tabs: known ? state.tabs : [...state.tabs, action.tab],
    activeID: action.tab.id,
    focusID: action.tab.id,
    focusOrigin: action.origin,
    error: null
  }
}

function closed(state: TabState, action: Extract<TabAction, { type: 'closed' }>): TabState {
  const index = state.tabs.findIndex((tab) => tab.id === action.id)
  if (index < 0) return state
  const rest = state.tabs.filter((tab) => tab.id !== action.id)
  const active = state.activeID === action.id ? (rest[index] ?? rest[index - 1] ?? null) : null
  return {
    ...state,
    tabs: rest,
    activeID: state.activeID === action.id ? (active?.id ?? null) : state.activeID,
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
      return loaded(action)
    case 'created':
      return created(state, action)
    case 'closed':
      return closed(state, action)
    case 'renameFailed':
      return renameFailed(state, action)
    case 'failed':
      return { ...state, ready: true, error: action.message }
    case 'select':
      return state.tabs.some((tab) => tab.id === action.id)
        ? { ...state, activeID: action.id, focusID: null, focusOrigin: null, error: null }
        : state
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

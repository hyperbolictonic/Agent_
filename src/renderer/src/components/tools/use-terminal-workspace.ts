import { useEffect, useReducer, useRef, useState, type RefObject } from 'react'
import type { TerminalTabInfo, TerminalTarget } from '../../../../shared/terminal'
import { EMPTY_TABS, reduceTabs, type TabAction } from './terminal-reducer'
import { MAX_PANES, reconcile, type PaneLayout, type PaneState } from './terminal-panes'

/** Each workspace remembers its panes and tabs across panel unmounts. */
const layouts = new Map<string, PaneLayout>()

/** One ensure per workspace, shared by StrictMode's double mount. */
const ensuring = new Map<string, Promise<TerminalTabInfo[]>>()

const INITIAL_COLS = 80
const INITIAL_ROWS = 24

/** The stable key for a workspace's terminal tabs. */
export function scopeKey(target: TerminalTarget): string {
  return 'chatID' in target ? `chat:${target.chatID}` : `bot:${target.botID}`
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

function currentOrigin(): HTMLElement | null {
  return document.activeElement instanceof HTMLElement ? document.activeElement : null
}

function ensureTabs(target: TerminalTarget): Promise<TerminalTabInfo[]> {
  const key = scopeKey(target)
  const pending = ensuring.get(key)
  if (pending) return pending
  const created = window.api
    .ensureTerminal({
      target,
      cols: INITIAL_COLS,
      rows: INITIAL_ROWS,
      attachID: crypto.randomUUID()
    })
    .then((opened) => [opened])
    .finally(() => {
      ensuring.delete(key)
    })
  ensuring.set(key, created)
  return created
}

/** Load this workspace's tabs, restoring its pane layout when possible. */
function useTerminalLoad(
  target: TerminalTarget,
  dispatch: (action: TabAction) => void,
  exits: RefObject<Map<string, number>>
): void {
  useEffect(() => {
    let disposed = false
    const origin = currentOrigin()
    const load = async (): Promise<void> => {
      let list = await window.api.listTerminals(target)
      if (list.length === 0) {
        await ensureTabs(target)
        list = await window.api.listTerminals(target)
      }
      if (disposed) return
      const ended = exits.current
      const tabs = list.map((tab) =>
        ended.has(tab.id) ? { ...tab, exited: true, exitCode: ended.get(tab.id) ?? null } : tab
      )
      dispatch({
        type: 'loaded',
        tabs,
        layout: reconcile(layouts.get(scopeKey(target)) ?? null, tabs),
        origin
      })
    }
    void load().catch((cause: unknown) => {
      if (!disposed) dispatch({ type: 'failed', message: messageOf(cause) })
    })
    return () => {
      disposed = true
    }
  }, [target, dispatch, exits])
}

/** Keep the workspace's pane arrangement for the next mount. */
function usePaneMemory(
  scope: string,
  panes: PaneState[],
  focusedPaneID: string | null,
  ready: boolean
): void {
  useEffect(() => {
    if (!ready) return
    layouts.set(scope, { panes, focusedPaneID })
  }, [scope, panes, focusedPaneID, ready])
}

/** Shells that end before the list arrives are replayed into the next load. */
function useTerminalExit(
  dispatch: (action: TabAction) => void,
  exits: RefObject<Map<string, number>>
): void {
  useEffect(
    () =>
      window.api.onTerminalExit((event) => {
        exits.current.set(event.id, event.exitCode)
        dispatch({ type: 'exited', id: event.id, exitCode: event.exitCode })
      }),
    [dispatch, exits]
  )
}

/** Closing the last tab leaves the empty state, so land on its start button. */
function useEmptyFocus(
  ready: boolean,
  count: number,
  focusEmpty: RefObject<boolean>,
  button: RefObject<HTMLButtonElement | null>
): void {
  useEffect(() => {
    if (!focusEmpty.current || !ready || count > 0) return
    const frame = requestAnimationFrame(() => {
      focusEmpty.current = false
      button.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, count, focusEmpty, button])
}

/** The tab and pane commands the terminal panel can issue. */
export interface TerminalActions {
  select: (id: string) => void
  create: () => void
  split: () => void
  close: (id: string) => void
  rename: (id: string, title: string) => void
  focusPane: (id: string) => void
  moveTab: (id: string, paneID: string) => void
  closePane: (id: string) => void
}

function useTerminalActions(input: {
  target: TerminalTarget
  tabs: TerminalTabInfo[]
  paneCount: number
  dispatch: (action: TabAction) => void
  exits: RefObject<Map<string, number>>
  focusEmpty: RefObject<boolean>
  setTabFocus: (next: (current: number) => number) => void
}): TerminalActions {
  const { target, tabs, paneCount, dispatch, exits, focusEmpty, setTabFocus } = input

  const makeTab = (action: 'created' | 'split'): void => {
    if (action === 'split' && paneCount >= MAX_PANES) return
    const origin = currentOrigin()
    void window.api
      .createTerminal({
        target,
        cols: INITIAL_COLS,
        rows: INITIAL_ROWS,
        attachID: crypto.randomUUID()
      })
      .then((opened) => dispatch({ type: action, tab: opened, origin }))
      .catch((cause: unknown) => dispatch({ type: 'failed', message: messageOf(cause) }))
  }

  const select = (id: string): void => dispatch({ type: 'select', id })
  const create = (): void => makeTab('created')
  const split = (): void => makeTab(tabs.length === 0 ? 'created' : 'split')
  const focusPane = (id: string): void => dispatch({ type: 'focusPane', id })

  const close = (id: string): void => {
    window.api.closeTerminal(id)
    exits.current.delete(id)
    focusEmpty.current = true
    setTabFocus((current) => current + 1)
    dispatch({ type: 'closed', id })
  }

  const moveTab = (id: string, paneID: string): void => {
    dispatch({ type: 'moved', id, paneID })
    setTabFocus((current) => current + 1)
  }

  const closePane = (id: string): void => {
    dispatch({ type: 'closePane', id })
    setTabFocus((current) => current + 1)
  }

  const rename = (id: string, title: string): void => {
    const clean = title.trim().slice(0, 48)
    if (!clean) return
    const previous = tabs.find((tab) => tab.id === id)?.title
    dispatch({ type: 'renamed', id, title: clean })
    window.api.renameTerminal({ id, title: clean }).catch((cause: unknown) => {
      if (previous) {
        dispatch({
          type: 'renameFailed',
          id,
          title: clean,
          previous,
          message: messageOf(cause)
        })
      } else {
        dispatch({ type: 'failed', message: messageOf(cause) })
      }
    })
  }

  return { select, create, split, close, rename, focusPane, moveTab, closePane }
}

/** Everything the terminal pane needs for one workspace. */
export interface TerminalWorkspaceState extends TerminalActions {
  tabs: TerminalTabInfo[]
  panes: PaneState[]
  focusedPaneID: string | null
  activeID: string | null
  focusID: string | null
  focusOrigin: HTMLElement | null
  canSplit: boolean
  ready: boolean
  error: string | null
  tabFocus: number
  newTerminal: RefObject<HTMLButtonElement | null>
}

/** Load and operate one workspace's terminal tabs and panes. */
export function useTerminalWorkspace(target: TerminalTarget): TerminalWorkspaceState {
  const scope = scopeKey(target)
  const [state, dispatch] = useReducer(reduceTabs, EMPTY_TABS)
  const { tabs, panes, focusedPaneID, activeID, focusID, focusOrigin, ready, error } = state
  const [tabFocus, setTabFocus] = useState(0)
  const focusEmpty = useRef(false)
  const newTerminal = useRef<HTMLButtonElement>(null)
  const exits = useRef(new Map<string, number>())

  useTerminalLoad(target, dispatch, exits)
  usePaneMemory(scope, panes, focusedPaneID, ready)
  useTerminalExit(dispatch, exits)
  useEmptyFocus(ready, tabs.length, focusEmpty, newTerminal)
  const actions = useTerminalActions({
    target,
    tabs,
    paneCount: panes.length,
    dispatch,
    exits,
    focusEmpty,
    setTabFocus
  })

  return {
    tabs,
    panes,
    focusedPaneID,
    activeID,
    focusID,
    focusOrigin,
    canSplit: panes.length < MAX_PANES,
    ready,
    error,
    tabFocus,
    newTerminal,
    ...actions
  }
}

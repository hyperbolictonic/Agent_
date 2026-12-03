import { useEffect, useReducer, useRef, useState, type RefObject } from 'react'
import type { TerminalTabInfo, TerminalTarget } from '../../../../shared/terminal'
import { EMPTY_TABS, reduceTabs, type TabAction } from './terminal-reducer'
import { rememberLayout, storedLayout } from './terminal-layout-store'
import { useGroupMoves, useTabLifecycle } from './use-terminal-commands'
import {
  MAX_GROUP_TABS,
  reconcileGroups,
  type GroupColor,
  type GroupLayout,
  type SelectMode,
  type StripItem,
  type TabGroup
} from './terminal-groups'
import type { PaneState } from './terminal-panes'

/** Each workspace remembers its groups and strip across panel unmounts. */
const layouts = new Map<string, GroupLayout>()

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

/** Load this workspace's tabs, restoring its groups when possible. */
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
        layout: reconcileGroups(
          layouts.get(scopeKey(target)) ?? storedLayout(scopeKey(target)),
          tabs
        ),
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

/** Keep the workspace's group layout for the next mount. */
function useGroupMemory(
  scope: string,
  groups: TabGroup[],
  strip: StripItem[],
  expandedGroupID: string | null,
  activeID: string | null,
  selectedTabIDs: string[],
  anchorTabID: string | null,
  ready: boolean
): void {
  useEffect(() => {
    if (!ready) return
    const layout: GroupLayout = {
      groups,
      strip,
      expandedGroupID,
      activeTabID: activeID,
      selectedTabIDs,
      anchorTabID
    }
    layouts.set(scope, layout)
    rememberLayout(scope, layout)
  }, [scope, groups, strip, expandedGroupID, activeID, selectedTabIDs, anchorTabID, ready])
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
  focusEmptyRef: RefObject<boolean>,
  button: RefObject<HTMLButtonElement | null>
): void {
  useEffect(() => {
    if (!focusEmptyRef.current || !ready || count > 0) return
    const frame = requestAnimationFrame(() => {
      focusEmptyRef.current = false
      button.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, count, focusEmptyRef, button])
}

/** The group and terminal commands the panel can issue. */
export interface TerminalActions {
  selectTab: (id: string, mode?: SelectMode) => void
  selectGroup: (id: string) => void
  createStandalone: () => void
  createChild: (groupID?: string) => void
  createGroup: () => void
  close: (id: string) => void
  rename: (id: string, title: string) => void
  renameGroup: (id: string, name: string) => void
  colorGroup: (id: string, color: GroupColor) => void
  detachGroup: (id: string) => void
  closeGroup: (id: string) => void
  detachTab: (id: string) => void
  detachTabs: (ids: string[]) => void
  addToGroup: (ids: string[], groupID: string) => void
  groupTabs: (ids: string[]) => void
  dropTabs: (ids: string[], targetID: string, after: boolean) => void
  reorder: (draggedID: string, targetID: string, after: boolean) => void
}

function groupOf(groups: TabGroup[], id: string | null): TabGroup | undefined {
  return id ? groups.find((group) => group.tabs.includes(id)) : undefined
}

function panesFor(groups: TabGroup[], activeID: string | null): PaneState[] {
  const group = groupOf(groups, activeID)
  if (group) {
    return group.tabs.map((id) => ({ id, tabs: [id], activeID: id }))
  }
  return activeID ? [{ id: activeID, tabs: [activeID], activeID }] : []
}

function useTabCreation(input: {
  target: TerminalTarget
  groups: TabGroup[]
  activeID: string | null
  dispatch: (action: TabAction) => void
}): Pick<TerminalActions, 'createStandalone' | 'createChild' | 'createGroup'> {
  const { target, groups, activeID, dispatch } = input

  const create = (mode: 'standalone' | 'child' | 'group', groupID?: string): void => {
    const targetGroup = groupID
      ? groups.find((group) => group.id === groupID)
      : groupOf(groups, activeID)
    if (mode === 'child' && (!targetGroup || targetGroup.tabs.length >= MAX_GROUP_TABS)) return
    const origin = currentOrigin()
    const targetID = mode === 'group' ? crypto.randomUUID() : targetGroup?.id
    void window.api
      .createTerminal({
        target,
        cols: INITIAL_COLS,
        rows: INITIAL_ROWS,
        attachID: crypto.randomUUID()
      })
      .then((opened) => dispatch({ type: 'created', tab: opened, mode, groupID: targetID, origin }))
      .catch((cause: unknown) => dispatch({ type: 'failed', message: messageOf(cause) }))
  }

  return {
    createStandalone: () => create('standalone'),
    createChild: (groupID?: string) => create('child', groupID),
    createGroup: () => create('group')
  }
}

function useTerminalActions(input: {
  target: TerminalTarget
  tabs: TerminalTabInfo[]
  groups: TabGroup[]
  activeID: string | null
  dispatch: (action: TabAction) => void
  exits: RefObject<Map<string, number>>
  focusEmptyRef: RefObject<boolean>
  setTabFocus: (next: (current: number) => number) => void
}): TerminalActions {
  const { target, tabs, groups, activeID, dispatch, exits, focusEmptyRef, setTabFocus } = input
  const creation = useTabCreation({ target, groups, activeID, dispatch })
  const lifecycle = useTabLifecycle({ tabs, groups, dispatch, exits, focusEmptyRef, setTabFocus })
  const moves = useGroupMoves({ groups, dispatch, setTabFocus })

  const selectTab = (id: string, mode: SelectMode = 'plain'): void => {
    dispatch({ type: 'selectTab', id, mode })
    if (mode === 'plain') setTabFocus((current) => current + 1)
  }
  const selectGroup = (id: string): void => {
    dispatch({ type: 'selectGroup', id })
    setTabFocus((current) => current + 1)
  }

  return { selectTab, selectGroup, ...creation, ...lifecycle, ...moves }
}

/** Everything the terminal pane needs for one workspace. */
export interface TerminalWorkspaceState extends TerminalActions {
  tabs: TerminalTabInfo[]
  groups: TabGroup[]
  strip: StripItem[]
  expandedGroupID: string | null
  panes: PaneState[]
  focusedPaneID: string | null
  activeID: string | null
  selectedTabIDs: string[]
  anchorTabID: string | null
  focusID: string | null
  focusOrigin: HTMLElement | null
  canAddChild: boolean
  ready: boolean
  error: string | null
  tabFocus: number
  newTerminal: RefObject<HTMLButtonElement | null>
}

/** Load and operate one workspace's terminal groups. */
export function useTerminalWorkspace(target: TerminalTarget): TerminalWorkspaceState {
  const scope = scopeKey(target)
  const [state, dispatch] = useReducer(reduceTabs, EMPTY_TABS)
  const { tabs, groups, strip, expandedGroupID, activeID, focusID, focusOrigin, ready, error } =
    state
  const { selectedTabIDs, anchorTabID } = state
  const [tabFocus, setTabFocus] = useState(0)
  const focusEmptyRef = useRef(false)
  const newTerminal = useRef<HTMLButtonElement>(null)
  const exits = useRef(new Map<string, number>())
  const panes = panesFor(groups, activeID)
  const activeGroup = groupOf(groups, activeID)

  useTerminalLoad(target, dispatch, exits)
  useGroupMemory(
    scope,
    groups,
    strip,
    expandedGroupID,
    activeID,
    selectedTabIDs,
    anchorTabID,
    ready
  )
  useTerminalExit(dispatch, exits)
  useEmptyFocus(ready, tabs.length, focusEmptyRef, newTerminal)
  const actions = useTerminalActions({
    target,
    tabs,
    groups,
    activeID,
    dispatch,
    exits,
    focusEmptyRef,
    setTabFocus
  })

  return {
    tabs,
    groups,
    strip,
    expandedGroupID,
    panes,
    focusedPaneID: activeID,
    activeID,
    selectedTabIDs,
    anchorTabID,
    focusID,
    focusOrigin,
    canAddChild: Boolean(activeGroup && activeGroup.tabs.length < MAX_GROUP_TABS),
    ready,
    error,
    tabFocus,
    newTerminal,
    ...actions
  }
}

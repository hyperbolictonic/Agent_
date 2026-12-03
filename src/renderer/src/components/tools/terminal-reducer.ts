import type { TerminalTabInfo } from '../../../../shared/terminal'
import {
  MAX_GROUP_TABS,
  selectTabs,
  visibleTabs,
  type GroupColor,
  type GroupLayout,
  type SelectMode,
  type StripItem,
  type TabGroup
} from './terminal-groups'
import {
  createEmptyGroup,
  detachTab,
  detachTabs,
  groupSelection,
  moveTabsToGroup,
  moveTabsToItem,
  reorderStrip
} from './terminal-group-moves'

/** One workspace's terminals, groups, strip and focus state. */
export interface TabState {
  tabs: TerminalTabInfo[]
  groups: TabGroup[]
  strip: StripItem[]
  expandedGroupID: string | null
  /** The focused child tab or standalone tab. */
  activeID: string | null
  /** Tabs picked for a group action; the active tab is always among them. */
  selectedTabIDs: string[]
  /** Where a shift-click range starts. */
  anchorTabID: string | null
  /** Tabs that produced output while you were looking at another group. */
  unreadIDs: string[]
  /** The tab whose shell may take focus; cleared once another tab is picked. */
  focusID: string | null
  /** Who had focus when that tab was requested; null means "capture at mount". */
  focusOrigin: HTMLElement | null
  ready: boolean
  error: string | null
}

/** Every change a terminal workspace can make. */
export type TabAction =
  | { type: 'loaded'; tabs: TerminalTabInfo[]; layout: GroupLayout; origin: HTMLElement | null }
  | { type: 'failed'; message: string }
  | { type: 'selectTab'; id: string; mode?: SelectMode }
  | { type: 'selectGroup'; id: string }
  | {
      type: 'created'
      tab: TerminalTabInfo
      mode: 'standalone' | 'child'
      groupID?: string
      origin: HTMLElement | null
    }
  | { type: 'emptyGroup'; groupID: string }
  | { type: 'closed'; id: string }
  | { type: 'closedGroup'; id: string }
  | { type: 'detachedGroup'; id: string }
  | { type: 'detachedTab'; id: string }
  | { type: 'detachedTabs'; ids: string[] }
  | { type: 'movedToGroup'; ids: string[]; groupID: string }
  | { type: 'grouped'; ids: string[]; groupID: string }
  | { type: 'dropped'; ids: string[]; targetID: string; after: boolean }
  | { type: 'reordered'; draggedID: string; targetID: string; after: boolean }
  | { type: 'renamed'; id: string; title: string }
  | { type: 'renamedGroup'; id: string; name: string }
  | { type: 'coloredGroup'; id: string; color: GroupColor }
  | { type: 'renameFailed'; id: string; title: string; previous: string; message: string }
  | { type: 'exited'; id: string; exitCode: number }
  | { type: 'activity'; id: string }

/** The state before a workspace's terminals have loaded. */
export const EMPTY_TABS: TabState = {
  tabs: [],
  groups: [],
  strip: [],
  expandedGroupID: null,
  activeID: null,
  selectedTabIDs: [],
  anchorTabID: null,
  unreadIDs: [],
  focusID: null,
  focusOrigin: null,
  ready: false,
  error: null
}

function groupOf(groups: TabGroup[], id: string | null): TabGroup | undefined {
  if (!id) return undefined
  return groups.find((group) => group.tabs.includes(id))
}

function tabExists(strip: StripItem[], id: string): boolean {
  return strip.some((item) => item.kind === 'tab' && item.id === id)
}

/** The active child for a group, falling back to its first child. */
function groupActive(group: TabGroup): string | null {
  return group.activeTabID && group.tabs.includes(group.activeTabID)
    ? group.activeTabID
    : (group.tabs[0] ?? null)
}

/** Pick the nearest surviving top-level item after a close. */
function nearestActive(
  groups: TabGroup[],
  strip: StripItem[],
  removedIndex: number
): string | null {
  for (let index = Math.max(removedIndex, 0); index < strip.length; index += 1) {
    const item = strip[index]
    if (item.kind === 'group') {
      const group = groups.find((candidate) => candidate.id === item.id)
      const active = group ? groupActive(group) : null
      if (active) return active
    } else {
      return item.id
    }
  }
  for (let index = removedIndex - 1; index >= 0; index -= 1) {
    const item = strip[index]
    if (item.kind === 'group') {
      const group = groups.find((candidate) => candidate.id === item.id)
      const active = group ? groupActive(group) : null
      if (active) return active
    } else {
      return item.id
    }
  }
  return null
}

function loaded(state: TabState, action: Extract<TabAction, { type: 'loaded' }>): TabState {
  const { groups, strip, activeTabID, selectedTabIDs, anchorTabID } = action.layout
  const owner = groupOf(groups, activeTabID)
  const active =
    activeTabID ?? groups[0]?.activeTabID ?? strip.find((item) => item.kind === 'tab')?.id ?? null
  const expandedGroupID = active ? (owner?.id ?? null) : (action.layout.expandedGroupID ?? null)
  return {
    ...state,
    tabs: action.tabs,
    groups,
    strip,
    expandedGroupID,
    activeID: active,
    selectedTabIDs: selectedTabIDs.length ? selectedTabIDs : active ? [active] : [],
    anchorTabID: anchorTabID ?? active,
    unreadIDs: [],
    focusID: active,
    focusOrigin: action.origin,
    ready: true,
    error: null
  }
}

function selectTab(state: TabState, id: string, mode: SelectMode = 'plain'): TabState {
  if (mode !== 'plain') {
    const visible = visibleTabs(state.strip, state.groups, state.tabs, state.expandedGroupID)
    const selection = selectTabs(
      { selectedTabIDs: state.selectedTabIDs, anchorTabID: state.anchorTabID },
      visible.map((tab) => tab.id),
      id,
      mode
    )
    return { ...state, ...selection, error: null }
  }
  const owner = groupOf(state.groups, id)
  if (!owner) {
    return {
      ...state,
      strip: tabExists(state.strip, id) ? state.strip : [...state.strip, { kind: 'tab', id }],
      expandedGroupID: null,
      activeID: id,
      selectedTabIDs: [id],
      anchorTabID: id,
      unreadIDs: state.unreadIDs.filter((tabID) => tabID !== id),
      focusID: null,
      focusOrigin: null,
      error: null
    }
  }
  return {
    ...state,
    groups: state.groups.map((group) =>
      group.id === owner.id ? { ...group, activeTabID: id } : group
    ),
    expandedGroupID: owner.id,
    activeID: id,
    selectedTabIDs: [id],
    anchorTabID: id,
    unreadIDs: state.unreadIDs.filter((tabID) => tabID !== id),
    focusID: null,
    focusOrigin: null,
    error: null
  }
}

function selectGroup(state: TabState, id: string): TabState {
  const group = state.groups.find((candidate) => candidate.id === id)
  if (!group) return state
  const active = groupActive(group)
  const expandedGroupID = state.expandedGroupID === id ? null : id
  return {
    ...state,
    groups: state.groups.map((candidate) =>
      candidate.id === id ? { ...candidate, activeTabID: active } : candidate
    ),
    expandedGroupID,
    activeID: active,
    selectedTabIDs: active ? [active] : [],
    anchorTabID: active,
    unreadIDs: state.unreadIDs.filter((tabID) => !group.tabs.includes(tabID)),
    focusID: null,
    focusOrigin: null,
    error: null
  }
}

/** A state-shaped view of the pure group layout functions. */
function layoutOf(state: TabState): GroupLayout {
  return {
    groups: state.groups,
    strip: state.strip,
    expandedGroupID: state.expandedGroupID,
    activeTabID: state.activeID,
    selectedTabIDs: state.selectedTabIDs,
    anchorTabID: state.anchorTabID
  }
}

/** Apply a pure layout change and keep focus on the strip. */
function applyLayout(state: TabState, layout: GroupLayout): TabState {
  const shown = new Set<string>(layout.activeTabID ? [layout.activeTabID] : [])
  const expanded = layout.groups.find((group) => group.id === layout.expandedGroupID)
  for (const id of expanded?.tabs ?? []) shown.add(id)
  return {
    ...state,
    groups: layout.groups,
    strip: layout.strip,
    expandedGroupID: layout.expandedGroupID,
    activeID: layout.activeTabID,
    selectedTabIDs: layout.selectedTabIDs,
    anchorTabID: layout.anchorTabID,
    unreadIDs: state.unreadIDs.filter((id) => !shown.has(id)),
    focusID: null,
    focusOrigin: null,
    error: null
  }
}

function added(state: TabState, action: Extract<TabAction, { type: 'created' }>): TabState {
  const { tab, mode, origin } = action
  if (state.tabs.some((item) => item.id === tab.id)) return state
  const tabs = [...state.tabs, tab]

  const group = mode === 'child' ? state.groups.find((item) => item.id === action.groupID) : null
  if (group && group.tabs.length < MAX_GROUP_TABS) {
    return {
      ...state,
      tabs,
      groups: state.groups.map((item) =>
        item.id === group.id ? { ...item, tabs: [...item.tabs, tab.id], activeTabID: tab.id } : item
      ),
      expandedGroupID: group.id,
      activeID: tab.id,
      selectedTabIDs: [tab.id],
      anchorTabID: tab.id,
      focusID: tab.id,
      focusOrigin: origin,
      error: null
    }
  }

  return {
    ...state,
    tabs,
    strip: [...state.strip, { kind: 'tab', id: tab.id }],
    expandedGroupID: mode === 'standalone' || !group ? null : state.expandedGroupID,
    activeID: tab.id,
    selectedTabIDs: [tab.id],
    anchorTabID: tab.id,
    focusID: tab.id,
    focusOrigin: origin,
    error: null
  }
}

function closed(state: TabState, id: string): TabState {
  const owner = groupOf(state.groups, id)
  let groups = state.groups
  let strip = state.strip
  let expandedGroupID = state.expandedGroupID
  let activeID = state.activeID

  if (owner) {
    const children = owner.tabs.filter((tabID) => tabID !== id)
    if (children.length > 0) {
      const active =
        activeID === id
          ? (children[Math.max(owner.tabs.indexOf(id) - 1, 0)] ?? children[0])
          : activeID
      groups = groups.map((group) =>
        group.id === owner.id ? { ...group, tabs: children, activeTabID: active } : group
      )
      activeID = active
    } else {
      const index = strip.findIndex((item) => item.kind === 'group' && item.id === owner.id)
      groups = groups.filter((group) => group.id !== owner.id)
      strip = strip.filter((item) => !(item.kind === 'group' && item.id === owner.id))
      expandedGroupID = null
      activeID = nearestActive(groups, strip, index)
    }
  } else {
    const index = strip.findIndex((item) => item.kind === 'tab' && item.id === id)
    strip = strip.filter((item) => !(item.kind === 'tab' && item.id === id))
    if (activeID === id) {
      const next = nearestActive(groups, strip, index)
      const owner = groups.find((group) => next && group.tabs.includes(next))
      expandedGroupID = owner?.id ?? null
      activeID = next
    }
  }

  return {
    ...state,
    tabs: state.tabs.filter((tab) => tab.id !== id),
    groups,
    strip,
    expandedGroupID,
    activeID,
    selectedTabIDs: (activeID ? [activeID] : []).filter((tabID) => tabID !== id),
    anchorTabID: state.anchorTabID === id ? activeID : state.anchorTabID,
    unreadIDs: state.unreadIDs.filter((tabID) => tabID !== id),
    focusID: null,
    focusOrigin: null
  }
}

function closedGroup(state: TabState, id: string): TabState {
  const group = state.groups.find((candidate) => candidate.id === id)
  if (!group) return state
  const index = state.strip.findIndex((item) => item.kind === 'group' && item.id === id)
  const groups = state.groups.filter((candidate) => candidate.id !== id)
  const strip = state.strip.filter((item) => !(item.kind === 'group' && item.id === id))
  const closed = new Set(group.tabs)
  const wasActive = group.tabs.includes(state.activeID ?? '')
  const next = wasActive ? nearestActive(groups, strip, index) : state.activeID
  const owner = groupOf(groups, next)
  return {
    ...state,
    tabs: state.tabs.filter((tab) => !closed.has(tab.id)),
    groups,
    strip,
    expandedGroupID: wasActive
      ? (owner?.id ?? null)
      : state.expandedGroupID === id
        ? null
        : state.expandedGroupID,
    activeID: next,
    selectedTabIDs: state.selectedTabIDs.filter((tabID) => !closed.has(tabID)),
    anchorTabID: closed.has(state.anchorTabID ?? '') ? next : state.anchorTabID,
    unreadIDs: state.unreadIDs.filter((tabID) => !closed.has(tabID)),
    focusID: null,
    focusOrigin: null
  }
}

function detachedGroup(state: TabState, id: string): TabState {
  const group = state.groups.find((candidate) => candidate.id === id)
  if (!group) return state
  const index = state.strip.findIndex((item) => item.kind === 'group' && item.id === id)
  const strip = state.strip.filter((item) => !(item.kind === 'group' && item.id === id))
  strip.splice(
    Math.max(index, 0),
    0,
    ...group.tabs.map((tabID) => ({ kind: 'tab' as const, id: tabID }))
  )
  const active = group.activeTabID ?? group.tabs[0] ?? nearestActive(state.groups, strip, index)
  return {
    ...state,
    groups: state.groups.filter((candidate) => candidate.id !== id),
    strip,
    expandedGroupID: null,
    activeID: active,
    selectedTabIDs: active ? [active] : [],
    anchorTabID: active,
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

/** Mark a hidden tab unread; tabs in the visible group are already on screen. */
function activity(state: TabState, id: string): TabState {
  if (!state.tabs.some((tab) => tab.id === id)) return state
  if (id === state.activeID) return state
  const owner = groupOf(state.groups, id)
  if (owner && state.activeID && owner.tabs.includes(state.activeID)) return state
  if (state.unreadIDs.includes(id)) return state
  return { ...state, unreadIDs: [...state.unreadIDs, id] }
}

/** Sequential updates: two closes in one tick must not resurrect each other. */
export function reduceTabs(state: TabState, action: TabAction): TabState {
  switch (action.type) {
    case 'loaded':
      return loaded(state, action)
    case 'created':
      return added(state, action)
    case 'emptyGroup':
      return applyLayout(state, createEmptyGroup(layoutOf(state), action.groupID))
    case 'selectTab':
      return selectTab(state, action.id, action.mode)
    case 'selectGroup':
      return selectGroup(state, action.id)
    case 'closed':
      return closed(state, action.id)
    case 'closedGroup':
      return closedGroup(state, action.id)
    case 'detachedGroup':
      return detachedGroup(state, action.id)
    case 'detachedTab':
      return applyLayout(state, detachTab(layoutOf(state), action.id))
    case 'detachedTabs':
      return applyLayout(state, detachTabs(layoutOf(state), action.ids))
    case 'movedToGroup':
      return applyLayout(state, moveTabsToGroup(layoutOf(state), action.ids, action.groupID))
    case 'grouped':
      return applyLayout(state, groupSelection(layoutOf(state), action.ids, action.groupID))
    case 'dropped':
      return applyLayout(
        state,
        moveTabsToItem(layoutOf(state), action.ids, action.targetID, action.after)
      )
    case 'reordered':
      return applyLayout(
        state,
        reorderStrip(layoutOf(state), action.draggedID, action.targetID, action.after)
      )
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
    case 'renamedGroup':
      return {
        ...state,
        groups: state.groups.map((group) =>
          group.id === action.id ? { ...group, name: action.name } : group
        )
      }
    case 'coloredGroup':
      return {
        ...state,
        groups: state.groups.map((group) =>
          group.id === action.id ? { ...group, color: action.color } : group
        )
      }
    case 'exited':
      return {
        ...state,
        tabs: state.tabs.map((tab) =>
          tab.id === action.id ? { ...tab, exited: true, exitCode: action.exitCode } : tab
        )
      }
    case 'activity':
      return activity(state, action.id)
  }
}

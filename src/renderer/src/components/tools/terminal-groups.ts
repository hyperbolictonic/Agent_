import { AGENT_BACKGROUND_COLORS } from '../../lib/agent-icons'
import { normalizeHexColor } from '../common/color-value'
import type { TerminalTabInfo } from '../../../../shared/terminal'

/** The maximum number of child terminals a group can own. */
export const MAX_GROUP_TABS = 4
/** The chart-token colours saved by earlier layouts; new groups pick hex colours instead. */
export const GROUP_COLORS = ['chart-1', 'chart-2', 'chart-3', 'chart-5'] as const
/** A group colour: a canonical `#rrggbb` hex from the picker, or a legacy chart token. */
export type GroupColor = string

/** A named collection of terminals displayed together in the pane grid. */
export interface TabGroup {
  id: string
  name: string
  color: GroupColor
  tabs: string[]
  activeTabID: string | null
}

/** One pane in the active group: the child tabs and the one it shows. */
export interface PaneState {
  id: string
  tabs: string[]
  activeID: string | null
}

/** One top-level group chip or standalone terminal in strip order. */
export type StripItem = { kind: 'group'; id: string } | { kind: 'tab'; id: string }

/** Persisted display, active and selection state for one terminal workspace. */
export interface GroupLayout {
  groups: TabGroup[]
  strip: StripItem[]
  expandedGroupID: string | null
  activeTabID: string | null
  selectedTabIDs: string[]
  anchorTabID: string | null
}

/** Restore saved membership against live shells, migrating unassigned shells to standalone items. */
export function reconcileGroups(saved: GroupLayout | null, tabs: TerminalTabInfo[]): GroupLayout {
  const ids = tabs.map(({ id }) => id)
  const known = new Set(ids)
  if (!saved) {
    return {
      groups: [],
      strip: ids.map((id) => ({ kind: 'tab', id })),
      expandedGroupID: null,
      activeTabID: ids.at(-1) ?? null,
      selectedTabIDs: [],
      anchorTabID: null
    }
  }
  const groups = saved.groups.flatMap((group) => {
    // A group saved with no members was created empty on purpose; keep it.
    if (!group.tabs.length) return [{ ...group, tabs: [], activeTabID: null }]
    const members = [...new Set(group.tabs.filter((id) => known.has(id)))].slice(0, MAX_GROUP_TABS)
    return members.length
      ? [
          {
            ...group,
            tabs: members,
            activeTabID: members.includes(group.activeTabID ?? '') ? group.activeTabID : members[0]
          }
        ]
      : []
  })
  const validGroups = new Map(groups.map((group) => [group.id, group]))
  const strip: StripItem[] = []
  const seen = new Set<string>()
  for (const item of saved.strip) {
    if (item.kind === 'tab') {
      if (
        known.has(item.id) &&
        !groups.some((group) => group.tabs.includes(item.id)) &&
        !seen.has(item.id)
      ) {
        strip.push(item)
        seen.add(item.id)
      }
    } else if (validGroups.has(item.id) && !seen.has(item.id)) {
      strip.push(item)
      seen.add(item.id)
    }
  }
  for (const group of groups)
    if (!seen.has(group.id)) {
      strip.push({ kind: 'group', id: group.id })
      seen.add(group.id)
    }
  const grouped = new Set(groups.flatMap(({ tabs: members }) => members))
  for (const id of ids)
    if (!grouped.has(id) && !strip.some((item) => item.kind === 'tab' && item.id === id))
      strip.push({ kind: 'tab', id })
  const expanded = validGroups.get(saved.expandedGroupID ?? '')
  const activeTabID = known.has(saved.activeTabID ?? '')
    ? saved.activeTabID
    : (expanded?.activeTabID ?? ids.at(-1) ?? null)
  return {
    groups,
    strip,
    expandedGroupID: expanded ? expanded.id : null,
    activeTabID,
    selectedTabIDs: saved.selectedTabIDs.filter((id) => known.has(id)),
    anchorTabID: known.has(saved.anchorTabID ?? '') ? saved.anchorTabID : null
  }
}

/** Every top-level tab or chip in the strip, plus an expanded group's children. */
export function visibleItems(
  strip: StripItem[],
  groups: TabGroup[],
  expandedGroupID: string | null
): string[] {
  return strip.flatMap((item) => {
    if (item.kind === 'tab') return [item.id]
    if (item.id !== expandedGroupID) return [item.id]
    const group = groups.find(({ id }) => id === item.id)
    return [item.id, ...(group?.tabs ?? [])]
  })
}

/** The terminal tabs currently visible in the strip, in strip order. */
export function visibleTabs(
  strip: StripItem[],
  groups: TabGroup[],
  tabs: TerminalTabInfo[],
  expandedGroupID: string | null
): TerminalTabInfo[] {
  return strip.flatMap((item) => {
    if (item.kind === 'tab') {
      const tab = tabs.find((candidate) => candidate.id === item.id)
      return tab ? [tab] : []
    }
    if (item.id !== expandedGroupID) return []
    const group = groups.find((candidate) => candidate.id === item.id)
    return group
      ? group.tabs.flatMap((id) => {
          const tab = tabs.find((candidate) => candidate.id === id)
          return tab ? [tab] : []
        })
      : []
  })
}

/** Return an inclusive range in visible strip-child order for shift selection. */
export function selectionRange(
  visibleIDs: string[],
  anchor: string | null,
  target: string
): string[] {
  const start = anchor ? visibleIDs.indexOf(anchor) : -1
  const end = visibleIDs.indexOf(target)
  if (start < 0 || end < 0) return end < 0 ? [] : [target]
  return visibleIDs.slice(Math.min(start, end), Math.max(start, end) + 1)
}

/** The pointer modifiers that decide how a tab click changes the selection. */
export type SelectMode = 'plain' | 'toggle' | 'range'

/** The selected tabs and the anchor a shift-click ranges from. */
export interface TabSelection {
  selectedTabIDs: string[]
  anchorTabID: string | null
}

/** Apply a plain, toggle or range click to the current selection. */
export function selectTabs(
  current: TabSelection,
  visibleIDs: string[],
  id: string,
  mode: SelectMode
): TabSelection {
  if (mode === 'plain') return { selectedTabIDs: [id], anchorTabID: id }
  if (mode === 'toggle') {
    const selected = current.selectedTabIDs.includes(id)
      ? current.selectedTabIDs.filter((candidate) => candidate !== id)
      : [...current.selectedTabIDs, id]
    return { selectedTabIDs: selected, anchorTabID: id }
  }
  const anchor = current.anchorTabID ?? id
  const selected = selectionRange(visibleIDs, anchor, id)
  return { selectedTabIDs: selected.length ? selected : [id], anchorTabID: anchor }
}

/** Pick the least-used palette colour so new groups stay distinguishable. */
export function nextGroupColor(groups: TabGroup[]): GroupColor {
  const counts = new Map<string, number>()
  for (const color of AGENT_BACKGROUND_COLORS) counts.set(color, 0)
  for (const group of groups) {
    const color = normalizeHexColor(group.color)
    if (color && counts.has(color)) counts.set(color, (counts.get(color) ?? 0) + 1)
  }
  return AGENT_BACKGROUND_COLORS.reduce((best, color) =>
    (counts.get(color) ?? 0) < (counts.get(best) ?? 0) ? color : best
  )
}

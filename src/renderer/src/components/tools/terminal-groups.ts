import type { TerminalTabInfo } from '../../../../shared/terminal'

/** The maximum number of child terminals a group can own. */
export const MAX_GROUP_TABS = 4
/** The supported named chart-token colours used by group chips. */
export const GROUP_COLORS = ['chart-1', 'chart-2', 'chart-3', 'chart-5'] as const
/** A group-chip colour token. */
export type GroupColor = (typeof GROUP_COLORS)[number]

/** A named collection of terminals displayed together in the pane grid. */
export interface TabGroup {
  id: string
  name: string
  color: GroupColor
  tabs: string[]
  activeTabID: string | null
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

/** Create a valid group with a stable first-child active terminal. */
export function createGroup(tabs: string[], id: string, name = 'Group'): TabGroup | null {
  if (tabs.length < 1 || tabs.length > MAX_GROUP_TABS) return null
  return { id, name, color: 'chart-1', tabs: [...tabs], activeTabID: tabs[0] }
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

/** Moves are all-or-nothing; source ordering is retained. */
/** Add selected terminals to a group atomically, rejecting a move beyond the four-child limit. */
export function moveTabsToGroup(
  layout: GroupLayout,
  selected: string[],
  groupID: string
): GroupLayout {
  const group = layout.groups.find(({ id }) => id === groupID)
  if (!group) return layout
  const chosen = new Set(selected)
  const moving = layout.strip
    .flatMap((item) => {
      if (item.kind === 'tab' && chosen.has(item.id)) return [item.id]
      if (item.kind === 'group')
        return (
          layout.groups.find(({ id }) => id === item.id)?.tabs.filter((id) => chosen.has(id)) ?? []
        )
      return []
    })
    .filter((id, index, all) => all.indexOf(id) === index)
  const additions = moving.filter((id) => !group.tabs.includes(id))
  if (group.tabs.length + additions.length > MAX_GROUP_TABS) return layout
  const sourceGroups = layout.groups.map((item) =>
    item.id === groupID ? item : { ...item, tabs: item.tabs.filter((id) => !chosen.has(id)) }
  )
  const nextGroups = sourceGroups
    .map((item) =>
      item.id === groupID
        ? {
            ...item,
            tabs: [...item.tabs, ...additions],
            activeTabID: additions.at(-1) ?? item.activeTabID
          }
        : item
    )
    .filter((item) => item.tabs.length)
  const nextStrip = layout.strip.flatMap((item) => {
    if (item.kind === 'tab' && chosen.has(item.id)) return []
    if (item.kind === 'group' && !nextGroups.some(({ id }) => id === item.id))
      return item.id === groupID ? [item] : []
    return [item]
  })
  return {
    ...layout,
    groups: nextGroups,
    strip: nextStrip,
    expandedGroupID: groupID,
    activeTabID: additions.at(-1) ?? layout.activeTabID
  }
}

/** Replace a group chip with its children as standalone tabs without closing shells. */
export function detachGroup(layout: GroupLayout, groupID: string): GroupLayout {
  const group = layout.groups.find(({ id }) => id === groupID)
  if (!group) return layout
  const index = layout.strip.findIndex((item) => item.kind === 'group' && item.id === groupID)
  const strip = layout.strip.filter((item) => !(item.kind === 'group' && item.id === groupID))
  strip.splice(Math.max(index, 0), 0, ...group.tabs.map((id) => ({ kind: 'tab' as const, id })))
  return {
    ...layout,
    groups: layout.groups.filter(({ id }) => id !== groupID),
    strip,
    expandedGroupID: null,
    activeTabID: group.activeTabID ?? group.tabs[0]
  }
}

/** Remove a group and return its child IDs for the caller to close in the main process. */
export function closeGroup(
  layout: GroupLayout,
  groupID: string
): { layout: GroupLayout; closedIDs: string[] } {
  const group = layout.groups.find(({ id }) => id === groupID)
  if (!group) return { layout, closedIDs: [] }
  const result = detachGroup(layout, groupID)
  return {
    layout: {
      ...result,
      strip: result.strip.filter((item) => item.kind !== 'tab' || !group.tabs.includes(item.id)),
      activeTabID: null,
      selectedTabIDs: result.selectedTabIDs.filter((id) => !group.tabs.includes(id))
    },
    closedIDs: group.tabs
  }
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

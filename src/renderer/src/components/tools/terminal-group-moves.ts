import {
  MAX_GROUP_TABS,
  nextGroupColor,
  type GroupLayout,
  type StripItem,
  type TabGroup
} from './terminal-groups'

/** The selected terminals in strip-child order, ignoring ids that no longer exist. */
function orderedSelection(layout: GroupLayout, selected: Set<string>): string[] {
  return layout.strip.flatMap((item) => {
    if (item.kind === 'tab') return selected.has(item.id) ? [item.id] : []
    const group = layout.groups.find(({ id }) => id === item.id)
    return (group?.tabs ?? []).filter((id) => selected.has(id))
  })
}

/** Remove members from their groups, dropping groups left empty. */
function groupsWithout(layout: GroupLayout, members: Set<string>): TabGroup[] {
  return layout.groups.flatMap((group) => {
    if (!group.tabs.some((id) => members.has(id))) return [group]
    const tabs = group.tabs.filter((id) => !members.has(id))
    if (!tabs.length) return []
    return [
      {
        ...group,
        tabs,
        activeTabID: tabs.includes(group.activeTabID ?? '') ? group.activeTabID : tabs[0]
      }
    ]
  })
}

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

/** Gather selected tabs into a new group at the first selected tab's position. */ export function groupSelection(
  layout: GroupLayout,
  selected: string[],
  groupID: string,
  name = 'Group'
): GroupLayout {
  const chosen = new Set(selected)
  const members = orderedSelection(layout, chosen).slice(0, MAX_GROUP_TABS)
  if (!members.length) return layout
  const memberSet = new Set(members)
  const groups = groupsWithout(layout, memberSet)
  const group: TabGroup = {
    id: groupID,
    name,
    color: nextGroupColor(groups),
    tabs: members,
    activeTabID: members.at(-1) ?? null
  }
  let inserted = false
  const strip: StripItem[] = []
  for (const item of layout.strip) {
    if (item.kind === 'tab') {
      if (!memberSet.has(item.id)) strip.push(item)
      else if (!inserted) {
        inserted = true
        strip.push({ kind: 'group', id: groupID })
      }
      continue
    }
    const before = layout.groups.find(({ id }) => id === item.id)
    const survives = groups.some(({ id }) => id === item.id)
    const heldMember = before?.tabs.some((id) => memberSet.has(id)) ?? false
    if (survives) strip.push(item)
    if (!inserted && heldMember) {
      inserted = true
      strip.push({ kind: 'group', id: groupID })
    }
  }
  if (!inserted) strip.push({ kind: 'group', id: groupID })
  return {
    ...layout,
    groups: [...groups, group],
    strip,
    expandedGroupID: groupID,
    activeTabID: group.activeTabID,
    selectedTabIDs: members,
    anchorTabID: members[0] ?? null
  }
}

/** Append an empty group, ready for tabs to be dropped into it. */
export function createEmptyGroup(
  layout: GroupLayout,
  groupID: string,
  name = 'Group'
): GroupLayout {
  const group: TabGroup = {
    id: groupID,
    name,
    color: nextGroupColor(layout.groups),
    tabs: [],
    activeTabID: null
  }
  return {
    ...layout,
    groups: [...layout.groups, group],
    strip: [...layout.strip, { kind: 'group', id: groupID }],
    expandedGroupID: groupID,
    activeTabID: null,
    selectedTabIDs: [],
    anchorTabID: null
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
    activeTabID: group.activeTabID ?? group.tabs[0] ?? null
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

/** Pull one terminal out of its group as a standalone tab after the chip. */
export function detachTab(layout: GroupLayout, tabID: string): GroupLayout {
  const group = layout.groups.find(({ tabs }) => tabs.includes(tabID))
  if (!group) return layout
  const index = layout.strip.findIndex((item) => item.kind === 'group' && item.id === group.id)
  const only = group.tabs.length === 1
  const groups = only
    ? layout.groups.filter(({ id }) => id !== group.id)
    : groupsWithout(layout, new Set([tabID]))
  const strip = [...layout.strip]
  if (only) strip.splice(Math.max(index, 0), 1, { kind: 'tab', id: tabID })
  else strip.splice(Math.max(index, 0) + 1, 0, { kind: 'tab', id: tabID })
  return {
    ...layout,
    groups,
    strip,
    expandedGroupID: only && layout.expandedGroupID === group.id ? null : layout.expandedGroupID,
    activeTabID: tabID,
    selectedTabIDs: [tabID],
    anchorTabID: tabID
  }
}

/** Move one top-level strip item next to another, keeping group and tab order. */
export function reorderStrip(
  layout: GroupLayout,
  draggedID: string,
  targetID: string,
  after: boolean
): GroupLayout {
  if (draggedID === targetID) return layout
  const from = layout.strip.findIndex(({ id }) => id === draggedID)
  const to = layout.strip.findIndex(({ id }) => id === targetID)
  if (from < 0 || to < 0) return layout
  const strip = [...layout.strip]
  const [item] = strip.splice(from, 1)
  const index = strip.findIndex(({ id }) => id === targetID)
  strip.splice(after ? index + 1 : index, 0, item)
  return { ...layout, strip }
}

/** Move one child terminal inside its group, keeping the others in order. */
export function reorderGroupTabs(
  layout: GroupLayout,
  groupID: string,
  draggedID: string,
  targetID: string,
  after: boolean
): GroupLayout {
  if (draggedID === targetID) return layout
  const group = layout.groups.find(({ id }) => id === groupID)
  if (!group || !group.tabs.includes(draggedID) || !group.tabs.includes(targetID)) return layout
  const tabs = [...group.tabs]
  tabs.splice(tabs.indexOf(draggedID), 1)
  const index = tabs.indexOf(targetID)
  tabs.splice(after ? index + 1 : index, 0, draggedID)
  return {
    ...layout,
    groups: layout.groups.map((candidate) =>
      candidate.id === groupID ? { ...candidate, tabs } : candidate
    )
  }
}

/** Move a block of top-level items next to another, keeping their own order. */
export function moveBlockNextTo(
  layout: GroupLayout,
  ids: string[],
  targetID: string,
  after: boolean
): GroupLayout {
  const moving = new Set(ids)
  const block = layout.strip.filter((item) => moving.has(item.id))
  if (!block.length || block.length === layout.strip.length) return layout
  const rest = layout.strip.filter((item) => !moving.has(item.id))
  const index = rest.findIndex(({ id }) => id === targetID)
  if (index < 0) return layout
  rest.splice(after ? index + 1 : index, 0, ...block)
  return { ...layout, strip: rest }
}

/** Move child terminals next to a standalone tab, detaching them first. */
export function moveTabsToItem(
  layout: GroupLayout,
  ids: string[],
  targetID: string,
  after: boolean
): GroupLayout {
  const targetGroup = layout.groups.find(({ tabs }) => tabs.includes(targetID))
  if (targetGroup) {
    const inside = ids.every((id) => targetGroup.tabs.includes(id))
    if (inside) {
      const ordered = targetGroup.tabs.filter((id) => ids.includes(id))
      return ordered.reduce(
        (next, id) => reorderGroupTabs(next, targetGroup.id, id, targetID, after),
        layout
      )
    }
    return moveTabsToGroup(layout, ids, targetGroup.id)
  }
  const detached = ids.reduce((next, id) => detachTab(next, id), layout)
  return moveBlockNextTo(detached, ids, targetID, after)
}

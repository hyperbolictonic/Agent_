import { describe, expect, it } from 'vitest'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import {
  nextGroupColor,
  reconcileGroups,
  selectTabs,
  selectionRange,
  visibleItems
} from './terminal-groups'
import {
  createEmptyGroup,
  detachTab,
  detachTabs,
  groupSelection,
  moveTabsToGroup,
  moveTabsToItem,
  reorderGroupTabs,
  reorderStrip
} from './terminal-group-moves'
import type { GroupColor, GroupLayout, TabGroup } from './terminal-groups'

const tab = (id: string): TerminalTabInfo => ({
  id,
  title: id,
  cwd: 'C:\\',
  exited: false,
  exitCode: null
})
const makeGroup = (tabs: string[], id: string, color: GroupColor = 'chart-1'): TabGroup => ({
  id,
  name: 'Group',
  color,
  tabs,
  activeTabID: tabs[0] ?? null
})
const group = makeGroup(['a', 'b'], 'g')
const layout: GroupLayout = {
  groups: [group],
  strip: [
    { kind: 'group', id: 'g' },
    { kind: 'tab', id: 'c' }
  ],
  expandedGroupID: 'g',
  activeTabID: 'a',
  selectedTabIDs: [],
  anchorTabID: 'a'
}

describe('terminal groups', () => {
  it('appends an empty group ready for tabs to be dropped in', () => {
    const next = createEmptyGroup(layout, 'new')
    expect(next.expandedGroupID).toBe('new')
    expect(next.activeTabID).toBeNull()
    expect(next.strip.at(-1)).toEqual({ kind: 'group', id: 'new' })
    expect(next.groups.at(-1)).toMatchObject({ id: 'new', tabs: [] })
    expect(moveTabsToGroup(next, ['c'], 'new').groups.at(-1)?.tabs).toEqual(['c'])
  })
  it('keeps intentional empty groups but drops groups whose shells all vanished', () => {
    const empty = createEmptyGroup(layout, 'new')
    expect(reconcileGroups(empty, [tab('a'), tab('c')]).groups.map(({ id }) => id)).toContain('new')
    const lost = reconcileGroups(layout, [tab('c')])
    expect(lost.groups.map(({ id }) => id)).not.toContain('g')
  })
  it('reconciles saved groups and migrates unsaved shells to standalone tabs', () => {
    expect(reconcileGroups(null, [tab('a'), tab('b')]).strip).toEqual([
      { kind: 'tab', id: 'a' },
      { kind: 'tab', id: 'b' }
    ])
    const saved = reconcileGroups(layout, [tab('a'), tab('c')])
    expect(saved.groups[0].tabs).toEqual(['a'])
    expect(saved.strip).toContainEqual({ kind: 'tab', id: 'c' })
  })
  it('moves atomically and refuses to exceed four members', () => {
    const full = { ...layout, groups: [{ ...group, tabs: ['a', 'b', 'c', 'd'] }] }
    expect(moveTabsToGroup(full, ['e'], 'g')).toEqual(full)
    expect(moveTabsToGroup(layout, ['c'], 'g').groups[0].tabs).toEqual(['a', 'b', 'c'])
  })
  it('computes an inclusive visible selection range', () => {
    expect(selectionRange(['a', 'b', 'c'], 'a', 'c')).toEqual(['a', 'b', 'c'])
    expect(selectionRange(['a', 'b'], 'missing', 'b')).toEqual(['b'])
  })
  it('applies plain, toggle and range clicks to the selection', () => {
    const empty = { selectedTabIDs: [], anchorTabID: null }
    expect(selectTabs(empty, ['a', 'b', 'c'], 'a', 'plain')).toEqual({
      selectedTabIDs: ['a'],
      anchorTabID: 'a'
    })
    expect(
      selectTabs({ selectedTabIDs: ['a'], anchorTabID: 'a' }, ['a', 'b'], 'b', 'toggle')
    ).toEqual({ selectedTabIDs: ['a', 'b'], anchorTabID: 'b' })
    expect(
      selectTabs({ selectedTabIDs: ['a'], anchorTabID: 'a' }, ['a', 'b', 'c'], 'c', 'range')
    ).toEqual({ selectedTabIDs: ['a', 'b', 'c'], anchorTabID: 'a' })
  })
  it('gathers a selection into a new group at the first selected position', () => {
    const loose: GroupLayout = {
      groups: [group],
      strip: [
        { kind: 'tab', id: 'x' },
        { kind: 'group', id: 'g' },
        { kind: 'tab', id: 'y' }
      ],
      expandedGroupID: 'g',
      activeTabID: 'a',
      selectedTabIDs: [],
      anchorTabID: 'a'
    }
    const next = groupSelection(loose, ['b', 'y'], 'new')
    expect(next.groups.find(({ id }) => id === 'new')?.tabs).toEqual(['b', 'y'])
    expect(next.groups.find(({ id }) => id === 'g')?.tabs).toEqual(['a'])
    expect(next.strip).toEqual([
      { kind: 'tab', id: 'x' },
      { kind: 'group', id: 'g' },
      { kind: 'group', id: 'new' }
    ])
    expect(next.expandedGroupID).toBe('new')
  })
  it('detaches one child and reorders groups and children', () => {
    const next = detachTab(layout, 'b')
    expect(next.groups[0].tabs).toEqual(['a'])
    expect(next.strip.slice(0, 2)).toEqual([
      { kind: 'group', id: 'g' },
      { kind: 'tab', id: 'b' }
    ])
    expect(reorderStrip(layout, 'c', 'g', false).strip[0]).toEqual({ kind: 'tab', id: 'c' })
    expect(reorderGroupTabs(layout, 'g', 'a', 'b', true).groups[0].tabs).toEqual(['b', 'a'])
  })
  it('moves a tab onto a group or next to a standalone tab', () => {
    const ontoGroup = moveTabsToItem(layout, ['c'], 'a', true)
    expect(ontoGroup.groups[0].tabs).toEqual(['a', 'b', 'c'])
    const nextToStandalone = moveTabsToItem(layout, ['b'], 'c', false)
    expect(nextToStandalone.groups[0].tabs).toEqual(['a'])
    expect(nextToStandalone.strip.slice(0, 3)).toEqual([
      { kind: 'group', id: 'g' },
      { kind: 'tab', id: 'b' },
      { kind: 'tab', id: 'c' }
    ])
  })

  it('detaches several children without reversing their order', () => {
    const three: GroupLayout = {
      ...layout,
      groups: [makeGroup(['a', 'b', 'c'], 'g')],
      strip: [
        { kind: 'group', id: 'g' },
        { kind: 'tab', id: 'd' }
      ]
    }
    expect(detachTabs(three, ['a', 'b', 'c']).strip).toEqual([
      { kind: 'tab', id: 'a' },
      { kind: 'tab', id: 'b' },
      { kind: 'tab', id: 'c' },
      { kind: 'tab', id: 'd' }
    ])
  })

  it('reuses a freed palette colour before repeating a used one', () => {
    const used = ['#fbbf24', '#a3e635', '#34d399'] as const
    const groups = used.map((color, index) => makeGroup(['a'], `g${index}`, color))
    expect(nextGroupColor(groups)).toBe('#f97316')
  })

  it('counts legacy chart tokens against no palette colour', () => {
    const groups = [makeGroup(['a'], 'g0', 'chart-1'), makeGroup(['b'], 'g1', 'chart-2')]
    expect(nextGroupColor(groups)).toBe('#f97316')
  })

  it('lists chips and expanded children in roving order', () => {
    expect(visibleItems(layout.strip, layout.groups, 'g')).toEqual(['g', 'a', 'b', 'c'])
    expect(visibleItems(layout.strip, layout.groups, null)).toEqual(['g', 'c'])
  })
})

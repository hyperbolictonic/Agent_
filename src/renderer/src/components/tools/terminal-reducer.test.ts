import { describe, expect, it } from 'vitest'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { EMPTY_TABS, reduceTabs, type TabState } from './terminal-reducer'
import type { TabGroup } from './terminal-groups'

function tab(id: string): TerminalTabInfo {
  return { id, title: id, cwd: '/work', exited: false, exitCode: null }
}

function group(id: string, tabs: string[]): TabGroup {
  return { id, name: 'Group', color: 'chart-1', tabs, activeTabID: tabs[0] }
}

function state(overrides: Partial<TabState>): TabState {
  return { ...EMPTY_TABS, ready: true, ...overrides }
}

describe('terminal unread activity', () => {
  it('marks a hidden standalone tab unread', () => {
    const before = state({
      tabs: [tab('a'), tab('b')],
      strip: [
        { kind: 'tab', id: 'a' },
        { kind: 'tab', id: 'b' }
      ],
      activeID: 'a',
      selectedTabIDs: ['a'],
      anchorTabID: 'a'
    })
    const after = reduceTabs(before, { type: 'activity', id: 'b' })
    expect(after.unreadIDs).toEqual(['b'])
  })

  it('ignores the tab on screen', () => {
    const before = state({
      tabs: [tab('a'), tab('b')],
      strip: [
        { kind: 'tab', id: 'a' },
        { kind: 'tab', id: 'b' }
      ],
      activeID: 'a',
      selectedTabIDs: ['a'],
      anchorTabID: 'a'
    })
    expect(reduceTabs(before, { type: 'activity', id: 'a' }).unreadIDs).toEqual([])
  })

  it('ignores a child of the expanded group', () => {
    const before = state({
      tabs: [tab('a'), tab('b'), tab('c')],
      groups: [group('g', ['a', 'b'])],
      strip: [
        { kind: 'group', id: 'g' },
        { kind: 'tab', id: 'c' }
      ],
      expandedGroupID: 'g',
      activeID: 'a',
      selectedTabIDs: ['a'],
      anchorTabID: 'a'
    })
    expect(reduceTabs(before, { type: 'activity', id: 'b' }).unreadIDs).toEqual([])
  })

  it('marks a child of a collapsed group unread', () => {
    const before = state({
      tabs: [tab('a'), tab('b'), tab('c')],
      groups: [group('g', ['a', 'b'])],
      strip: [
        { kind: 'group', id: 'g' },
        { kind: 'tab', id: 'c' }
      ],
      activeID: 'c',
      selectedTabIDs: ['c'],
      anchorTabID: 'c'
    })
    expect(reduceTabs(before, { type: 'activity', id: 'b' }).unreadIDs).toEqual(['b'])
  })

  it('clears the mark when the tab is opened', () => {
    const before = state({
      tabs: [tab('a'), tab('b')],
      strip: [
        { kind: 'tab', id: 'a' },
        { kind: 'tab', id: 'b' }
      ],
      activeID: 'a',
      selectedTabIDs: ['a'],
      anchorTabID: 'a',
      unreadIDs: ['b']
    })
    const after = reduceTabs(before, { type: 'selectTab', id: 'b' })
    expect(after.unreadIDs).toEqual([])
    expect(after.activeID).toBe('b')
  })

  it('forgets the mark when the tab closes', () => {
    const before = state({
      tabs: [tab('a'), tab('b')],
      strip: [
        { kind: 'tab', id: 'a' },
        { kind: 'tab', id: 'b' }
      ],
      activeID: 'a',
      selectedTabIDs: ['a'],
      anchorTabID: 'a',
      unreadIDs: ['b']
    })
    expect(reduceTabs(before, { type: 'closed', id: 'b' }).unreadIDs).toEqual([])
  })

  it('expands the group that owns the tab picked after a close', () => {
    const before = state({
      tabs: [tab('a'), tab('b'), tab('c')],
      groups: [group('g', ['a', 'b'])],
      strip: [
        { kind: 'group', id: 'g' },
        { kind: 'tab', id: 'c' }
      ],
      expandedGroupID: null,
      activeID: 'c',
      selectedTabIDs: ['c'],
      anchorTabID: 'c'
    })
    const after = reduceTabs(before, { type: 'closed', id: 'c' })
    expect(after.activeID).toBe('a')
    expect(after.expandedGroupID).toBe('g')
  })

  it('clears the mark when a move brings the tab on screen', () => {
    const before = state({
      tabs: [tab('a'), tab('b')],
      groups: [group('g', ['a'])],
      strip: [
        { kind: 'group', id: 'g' },
        { kind: 'tab', id: 'b' }
      ],
      expandedGroupID: 'g',
      activeID: 'a',
      selectedTabIDs: ['a'],
      anchorTabID: 'a',
      unreadIDs: ['b']
    })
    const after = reduceTabs(before, { type: 'movedToGroup', ids: ['b'], groupID: 'g' })
    expect(after.expandedGroupID).toBe('g')
    expect(after.activeID).toBe('b')
    expect(after.unreadIDs).toEqual([])
  })

  it('detaches a whole group into standalone tabs in order', () => {
    const before = state({
      tabs: [tab('a'), tab('b'), tab('c')],
      groups: [group('g', ['a', 'b'])],
      strip: [
        { kind: 'group', id: 'g' },
        { kind: 'tab', id: 'c' }
      ],
      expandedGroupID: 'g',
      activeID: 'a',
      selectedTabIDs: ['a'],
      anchorTabID: 'a'
    })
    const after = reduceTabs(before, { type: 'detachedGroup', id: 'g' })
    expect(after.groups).toEqual([])
    expect(after.strip).toEqual([
      { kind: 'tab', id: 'a' },
      { kind: 'tab', id: 'b' },
      { kind: 'tab', id: 'c' }
    ])
    expect(after.activeID).toBe('a')
  })
})

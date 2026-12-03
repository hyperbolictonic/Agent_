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
})

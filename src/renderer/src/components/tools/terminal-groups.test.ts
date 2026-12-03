import { describe, expect, it } from 'vitest'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import {
  closeGroup,
  createGroup,
  detachGroup,
  moveTabsToGroup,
  reconcileGroups,
  selectionRange
} from './terminal-groups'
import type { GroupLayout } from './terminal-groups'

const tab = (id: string): TerminalTabInfo => ({
  id,
  title: id,
  cwd: 'C:\\',
  exited: false,
  exitCode: null
})
const group = createGroup(['a', 'b'], 'g')!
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
  it('creates groups only with one to four members', () => {
    expect(createGroup(['a'], 'g')?.activeTabID).toBe('a')
    expect(createGroup([], 'g')).toBeNull()
    expect(createGroup(['a', 'b', 'c', 'd', 'e'], 'g')).toBeNull()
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
  it('detaches without losing children and closes only group members', () => {
    expect(detachGroup(layout, 'g').strip.slice(0, 2)).toEqual([
      { kind: 'tab', id: 'a' },
      { kind: 'tab', id: 'b' }
    ])
    expect(closeGroup(layout, 'g').closedIDs).toEqual(['a', 'b'])
  })
  it('computes an inclusive visible selection range', () => {
    expect(selectionRange(['a', 'b', 'c'], 'a', 'c')).toEqual(['a', 'b', 'c'])
    expect(selectionRange(['a', 'b'], 'missing', 'b')).toEqual(['b'])
  })
})

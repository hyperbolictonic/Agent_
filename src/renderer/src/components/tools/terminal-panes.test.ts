import { describe, expect, it } from 'vitest'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import {
  MAX_PANES,
  activeTab,
  addTab,
  closePane,
  focusedPane,
  moveTab,
  paneOf,
  reconcile,
  removeTab,
  type PaneState
} from './terminal-panes'
import { EMPTY_TABS, reduceTabs } from './terminal-reducer'

function tab(id: string): TerminalTabInfo {
  return { id, title: id, cwd: 'C:\\', exited: false, exitCode: null }
}

function pane(id: string, tabs: string[], activeID = tabs[0] ?? null): PaneState {
  return { id, tabs, activeID }
}

describe('reconcile', () => {
  it('drops stale tabs and appends orphans to the first pane', () => {
    const layout = reconcile(
      { panes: [pane('p1', ['a', 'b'], 'b'), pane('p2', ['gone'])], focusedPaneID: 'p2' },
      [tab('a'), tab('b'), tab('c')]
    )
    expect(layout.panes).toEqual([pane('p1', ['a', 'b', 'c'], 'b')])
    expect(layout.focusedPaneID).toBe('p1')
  })

  it('starts with one pane and selects the last tab when nothing is saved', () => {
    const layout = reconcile(null, [tab('a'), tab('b')])
    expect(layout.panes).toHaveLength(1)
    expect(layout.panes[0].tabs).toEqual(['a', 'b'])
    expect(layout.panes[0].activeID).toBe('b')
    expect(layout.focusedPaneID).toBe(layout.panes[0].id)
  })

  it('caps saved panes at four', () => {
    const panes = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id) => pane(id, [`${id}-tab`]))
    const tabs = panes.map((item) => tab(item.tabs[0]))
    const layout = reconcile({ panes, focusedPaneID: 'p1' }, tabs)
    expect(layout.panes).toHaveLength(MAX_PANES)
  })

  it('falls back to the first populated pane when the focused one is gone', () => {
    const layout = reconcile(
      { panes: [pane('p1', ['a']), pane('p2', ['b'])], focusedPaneID: 'missing' },
      [tab('a'), tab('b')]
    )
    expect(layout.focusedPaneID).toBe('p1')
    expect(activeTab(layout.panes, layout.focusedPaneID)).toBe('a')
  })
})

describe('removeTab', () => {
  it('selects the next tab when the closed one was active', () => {
    const result = removeTab([pane('p1', ['a', 'b', 'c'], 'b')], 'b')
    expect(result.panes).toEqual([pane('p1', ['a', 'c'], 'c')])
    expect(result.removedIndex).toBe(-1)
  })

  it('keeps the active tab when another is closed', () => {
    const result = removeTab([pane('p1', ['a', 'b'], 'b')], 'a')
    expect(result.panes).toEqual([pane('p1', ['b'], 'b')])
  })

  it('removes a pane when its last tab closes', () => {
    const result = removeTab([pane('p1', ['a']), pane('p2', ['b'])], 'a')
    expect(result.panes).toEqual([pane('p2', ['b'])])
    expect(result.removedIndex).toBe(0)
  })

  it('leaves one empty pane when the only tab closes', () => {
    const result = removeTab([pane('p1', ['a'])], 'a')
    expect(result.panes).toHaveLength(1)
    expect(result.panes[0].tabs).toEqual([])
    expect(result.panes[0].activeID).toBeNull()
    expect(result.removedIndex).toBe(0)
  })
})

describe('moveTab', () => {
  it('moves a tab to another pane and selects it there', () => {
    const panes = [pane('p1', ['a', 'b'], 'a'), pane('p2', ['c'], 'c')]
    expect(moveTab(panes, 'b', 'p2')).toEqual([pane('p1', ['a'], 'a'), pane('p2', ['c', 'b'], 'b')])
  })

  it('drops a source pane that the move emptied', () => {
    const panes = [pane('p1', ['a']), pane('p2', ['b'])]
    expect(moveTab(panes, 'a', 'p2')).toEqual([pane('p2', ['b', 'a'], 'a')])
  })

  it('selects a tab dropped on its own pane', () => {
    const panes = [pane('p1', ['a', 'b'], 'a')]
    expect(moveTab(panes, 'b', 'p1')).toEqual([pane('p1', ['a', 'b'], 'b')])
  })

  it('ignores an unknown target pane', () => {
    const panes = [pane('p1', ['a'])]
    expect(moveTab(panes, 'a', 'missing')).toBe(panes)
  })
})

describe('closePane', () => {
  it('folds the pane into the next one and keeps its processes', () => {
    const result = closePane([pane('p1', ['a']), pane('p2', ['b', 'c'], 'c')], 'p1')
    expect(result).toEqual({ panes: [pane('p2', ['b', 'c', 'a'], 'c')], targetID: 'p2' })
  })

  it('folds the last pane into the previous one', () => {
    const result = closePane([pane('p1', ['a'], 'a'), pane('p2', ['b'], 'b')], 'p2')
    expect(result).toEqual({ panes: [pane('p1', ['a', 'b'], 'a')], targetID: 'p1' })
  })

  it('uses the horizontal neighbour for pane 2 of a 2x2 grid', () => {
    const panes = [pane('p1', ['a']), pane('p2', ['b']), pane('p3', ['c']), pane('p4', ['d'])]
    const result = closePane(panes, 'p2')
    expect(result.panes).toEqual([
      pane('p1', ['a', 'b'], 'a'),
      pane('p3', ['c'], 'c'),
      pane('p4', ['d'], 'd')
    ])
    expect(result.targetID).toBe('p1')
  })

  it('refuses to close the only pane', () => {
    const panes = [pane('p1', ['a'])]
    expect(closePane(panes, 'p1')).toEqual({ panes, targetID: null })
  })
})

describe('addTab', () => {
  it('assigns a tab to the focused pane', () => {
    const panes = [pane('p1', ['a']), pane('p2', ['b'], 'b')]
    expect(addTab(panes, 'p2', 'c')).toEqual([panes[0], pane('p2', ['b', 'c'], 'c')])
  })

  it('creates a pane when the workspace has none', () => {
    const result = addTab([], null, 'a')
    expect(result).toHaveLength(1)
    expect(result[0].tabs).toEqual(['a'])
  })
})

describe('focusedPane and paneOf', () => {
  const panes = [pane('p1', ['a']), pane('p2', ['b'])]

  it('falls back to the first pane', () => {
    expect(focusedPane(panes, 'missing')).toBe(panes[0])
    expect(focusedPane(panes, 'p2')).toBe(panes[1])
  })

  it('finds the owning pane for a tab', () => {
    expect(paneOf(panes, 'b')?.id).toBe('p2')
    expect(paneOf(panes, 'missing')).toBeUndefined()
  })
})

describe('split limit', () => {
  it('adds the shell to the focused pane instead of a fifth pane', () => {
    const panes = ['p1', 'p2', 'p3', 'p4'].map((id) => pane(id, [`${id}-tab`]))
    const tabs = panes.map((item) => tab(item.tabs[0]))
    const state = {
      ...EMPTY_TABS,
      ready: true,
      tabs,
      panes,
      focusedPaneID: 'p4',
      activeID: 'p4-tab'
    }
    const next = reduceTabs(state, { type: 'split', tab: tab('e'), origin: null })
    expect(next.panes).toHaveLength(MAX_PANES)
    expect(next.panes[3].tabs).toEqual(['p4-tab', 'e'])
    expect(next.activeID).toBe('e')
    expect(next.focusID).toBe('e')
  })
})

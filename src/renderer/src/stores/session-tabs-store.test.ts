import { beforeEach, describe, expect, it } from 'vitest'
import type { SessionSummary } from '../../../shared/types'
import { sessionAncestorIDs } from './session-ancestors'
import {
  closeSessionTab,
  openSessionTab,
  recoverTabs,
  tabNeighbour,
  tabsForSession,
  useSessionTabsStore,
  type SessionTabGroups
} from './session-tabs-store'

function session(id: string, parentID?: string): SessionSummary {
  return { id, botID: 'bot', title: id, createdAt: 0, updatedAt: 0, parentID }
}

function open(...ids: string[]): SessionTabGroups {
  const [root, ...rest] = ids
  const sessions = [session(root), ...rest.map((id) => session(id, root))]
  let groups: SessionTabGroups = {}
  for (const id of ids) groups = openSessionTab(groups, sessions, id)
  return groups
}

describe('session tabs', () => {
  beforeEach(() => {
    useSessionTabsStore.setState({ groups: {}, anchor: null, anchorOutcome: null })
  })

  it('opens a child under its root, with the root as the main tab', () => {
    const sessions = [session('root'), session('child', 'root')]
    const groups = openSessionTab({}, sessions, 'child')
    expect(groups).toEqual({ root: ['root', 'child'] })
    expect(tabsForSession(groups, sessions, 'child')).toEqual(['root', 'child'])
  })

  it('keeps opening order when a tab is selected again', () => {
    const sessions = [session('root'), session('one', 'root'), session('two', 'root')]
    let groups = openSessionTab({}, sessions, 'one')
    groups = openSessionTab(groups, sessions, 'two')
    const reopened = openSessionTab(groups, sessions, 'root')
    expect(reopened).toBe(groups)
    expect(openSessionTab(reopened, sessions, 'one')).toBe(groups)
    expect(groups.root).toEqual(['root', 'one', 'two'])
  })

  it('opens a grandchild in the root workspace at its true depth', () => {
    const sessions = [session('root'), session('mid', 'root'), session('leaf', 'mid')]
    const groups = openSessionTab({}, sessions, 'leaf')
    expect(groups).toEqual({ root: ['root', 'leaf'] })
    expect(sessionAncestorIDs(sessions, 'leaf')).toEqual(['root', 'mid'])
  })

  it('treats a child with no listed parent as its own main tab', () => {
    const sessions = [session('orphan', 'gone')]
    const groups = openSessionTab({}, sessions, 'orphan')
    expect(groups).toEqual({ orphan: ['orphan'] })
    expect(tabsForSession(groups, sessions, 'orphan')).toHaveLength(1)
  })

  it('closes a child and selects its left neighbour', () => {
    const groups = open('root', 'one', 'two')
    const ids = groups.root
    expect(tabNeighbour(ids, 'two')).toBe('one')
    const closed = closeSessionTab(groups, 'two')
    expect(closed.root).toEqual(['root', 'one'])
  })

  it('refuses to close the main tab', () => {
    const groups = open('root', 'one')
    expect(closeSessionTab(groups, 'root')).toBe(groups)
    expect(closeSessionTab(groups, 'missing')).toBe(groups)
  })

  it('drops a vanished active tab to its left neighbour', () => {
    const groups = open('root', 'one', 'two')
    const recovered = recoverTabs(groups, [session('root'), session('one')], 'two')
    expect(recovered.lost).toBe(true)
    expect(recovered.active).toBe('one')
    expect(recovered.groups.root).toEqual(['root', 'one'])
  })

  it('keeps children when their parent vanishes and promotes the first child', () => {
    const groups = open('root', 'one', 'two')
    const recovered = recoverTabs(groups, [session('one', 'root'), session('two', 'root')], 'root')
    expect(recovered.active).toBe('one')
    expect(recovered.groups).toEqual({ root: ['one', 'two'] })
    expect(tabsForSession(recovered.groups, [session('one', 'root')], 'one')).toEqual([
      'one',
      'two'
    ])
  })

  it('drops a session from every workspace and prunes an emptied group', () => {
    useSessionTabsStore.setState({ groups: { a: ['a', 'shared'], b: ['b', 'shared'] } })
    useSessionTabsStore.getState().close('shared')
    expect(useSessionTabsStore.getState().groups).toEqual({ a: ['a'], b: ['b'] })

    const empty = recoverTabs({ a: ['a'] }, [], 'a')
    expect(empty.groups).toEqual({})
    expect(empty.active).toBeNull()
  })

  it('leaves the groups untouched when recovery changes nothing', () => {
    const groups = open('root', 'one')
    const sessions = [session('root'), session('one', 'root')]
    const recovered = recoverTabs(groups, sessions, 'one')
    expect(recovered.groups).toBe(groups)
    expect(recovered.lost).toBe(false)
    expect(recovered.active).toBe('one')
  })

  it('returns the surviving active id through the store action', () => {
    const sessions = [session('root'), session('one', 'root'), session('two', 'root')]
    useSessionTabsStore.setState({ groups: open('root', 'one', 'two') })
    const active = useSessionTabsStore.getState().recover(sessions, 'two')
    expect(active).toBe('two')
    expect(useSessionTabsStore.getState().groups.root).toEqual(['root', 'one', 'two'])
  })

  it('lets only the newest anchor request be consumed', () => {
    const first = useSessionTabsStore.getState().requestAnchor('root', 'one')
    const second = useSessionTabsStore.getState().requestAnchor('root', 'two')
    expect(second).toBeGreaterThan(first)
    expect(useSessionTabsStore.getState().anchor).toEqual({
      parentID: 'root',
      childID: 'two',
      token: second
    })

    expect(useSessionTabsStore.getState().consumeAnchor(first)).toBeNull()
    expect(useSessionTabsStore.getState().anchor?.token).toBe(second)

    expect(useSessionTabsStore.getState().consumeAnchor(second)).toEqual({
      parentID: 'root',
      childID: 'two',
      token: second
    })
    expect(useSessionTabsStore.getState().anchor).toBeNull()
  })

  it('cancels a pending anchor without consuming it', () => {
    useSessionTabsStore.getState().requestAnchor('root', 'one')
    useSessionTabsStore.getState().cancelAnchor()
    expect(useSessionTabsStore.getState().anchor).toBeNull()

    const token = useSessionTabsStore.getState().requestAnchor('root', 'one')
    useSessionTabsStore.getState().cancelAnchor()
    expect(useSessionTabsStore.getState().consumeAnchor(token)).toBeNull()
  })

  it('records the outcome of the live request only', () => {
    const first = useSessionTabsStore.getState().requestAnchor('root', 'one')
    const second = useSessionTabsStore.getState().requestAnchor('root', 'two')

    useSessionTabsStore.getState().settleAnchor(first, true)
    expect(useSessionTabsStore.getState().anchorOutcome).toBeNull()
    expect(useSessionTabsStore.getState().anchor?.token).toBe(second)

    useSessionTabsStore.getState().settleAnchor(second, false)
    expect(useSessionTabsStore.getState().anchor).toBeNull()
    expect(useSessionTabsStore.getState().anchorOutcome).toBe(false)
  })

  it('clears the last outcome with the next request and with a cancel', () => {
    const token = useSessionTabsStore.getState().requestAnchor('root', 'one')
    useSessionTabsStore.getState().settleAnchor(token, true)
    expect(useSessionTabsStore.getState().anchorOutcome).toBe(true)

    useSessionTabsStore.getState().requestAnchor('root', 'one')
    expect(useSessionTabsStore.getState().anchorOutcome).toBeNull()

    const cancelled = useSessionTabsStore.getState().requestAnchor('root', 'one')
    useSessionTabsStore.getState().settleAnchor(cancelled, true)
    useSessionTabsStore.getState().cancelAnchor()
    expect(useSessionTabsStore.getState().anchorOutcome).toBeNull()
  })
})

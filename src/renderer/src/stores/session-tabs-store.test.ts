import { beforeEach, describe, expect, it } from 'vitest'
import { useSessionTabsStore } from './session-tabs-store'

describe('session tab anchors', () => {
  beforeEach(() => {
    useSessionTabsStore.setState({ anchor: null, anchorOutcome: null })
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

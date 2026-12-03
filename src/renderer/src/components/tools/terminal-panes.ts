import type { TerminalTabInfo } from '../../../../shared/terminal'

/** One split pane: the tabs assigned to it and the one it shows. */
export interface PaneState {
  id: string
  tabs: string[]
  activeID: string | null
}

/** A workspace's pane arrangement, remembered across panel unmounts. */
export interface PaneLayout {
  panes: PaneState[]
  focusedPaneID: string | null
}

/** The most panes a workspace can show; four fills a 2x2 grid. */
export const MAX_PANES = 4

/** A fresh identifier for a new pane. */
export function newPaneID(): string {
  return crypto.randomUUID()
}

/** The pane that owns a tab, if any. */
export function paneOf(panes: PaneState[], tabID: string): PaneState | undefined {
  return panes.find((pane) => pane.tabs.includes(tabID))
}

/** The focused pane, falling back to the first one. */
export function focusedPane(
  panes: PaneState[],
  focusedPaneID: string | null
): PaneState | undefined {
  return panes.find((pane) => pane.id === focusedPaneID) ?? panes[0]
}

/** The tab the shared strip should select for a focused pane. */
export function activeTab(panes: PaneState[], focusedPaneID: string | null): string | null {
  const pane = focusedPane(panes, focusedPaneID)
  return pane?.activeID ?? pane?.tabs[0] ?? null
}

/** Rebuild a saved layout against the tabs main actually has right now. */
export function reconcile(saved: PaneLayout | null, tabs: TerminalTabInfo[]): PaneLayout {
  const known = new Set(tabs.map((tab) => tab.id))
  const panes: PaneState[] = []

  if (saved) {
    for (const pane of saved.panes.slice(0, 4)) {
      const ids = pane.tabs.filter((id) => known.has(id))
      if (ids.length === 0) continue
      panes.push({
        id: pane.id,
        tabs: ids,
        activeID: pane.activeID && ids.includes(pane.activeID) ? pane.activeID : ids[0]
      })
    }
  }

  const assigned = new Set(panes.flatMap((pane) => pane.tabs))
  const orphans = tabs.map((tab) => tab.id).filter((id) => !assigned.has(id))
  if (panes.length === 0) {
    const active = orphans.at(-1) ?? null
    panes.push({ id: newPaneID(), tabs: orphans, activeID: active })
  } else if (orphans.length > 0) {
    panes[0] = {
      ...panes[0],
      tabs: [...panes[0].tabs, ...orphans],
      activeID: panes[0].activeID ?? orphans[0]
    }
  }

  const focused =
    panes.find((pane) => pane.id === saved?.focusedPaneID && pane.tabs.length > 0) ??
    panes.find((pane) => pane.tabs.length > 0) ??
    panes[0]
  return { panes, focusedPaneID: focused?.id ?? null }
}

/** Remove one tab and, if its pane empties, the pane itself. */
export function removeTab(
  panes: PaneState[],
  tabID: string
): { panes: PaneState[]; removedIndex: number; paneID: string | null } {
  const index = panes.findIndex((pane) => pane.tabs.includes(tabID))
  if (index < 0) return { panes, removedIndex: -1, paneID: null }
  const pane = panes[index]
  const tabIndex = pane.tabs.indexOf(tabID)
  const tabs = pane.tabs.filter((id) => id !== tabID)

  if (tabs.length > 0) {
    const activeID =
      pane.activeID === tabID
        ? (tabs[tabIndex] ?? tabs[tabIndex - 1] ?? tabs[0] ?? null)
        : pane.activeID
    return {
      panes: panes.map((item, i) => (i === index ? { ...item, tabs, activeID } : item)),
      removedIndex: -1,
      paneID: pane.id
    }
  }

  const rest = panes.filter((_, i) => i !== index)
  if (rest.length > 0) return { panes: rest, removedIndex: index, paneID: null }
  return {
    panes: [{ id: newPaneID(), tabs: [], activeID: null }],
    removedIndex: index,
    paneID: null
  }
}

/** Move a tab to another pane, dropping the source pane if it empties. */
export function moveTab(panes: PaneState[], tabID: string, targetID: string): PaneState[] {
  const source = paneOf(panes, tabID)
  if (!source) return panes
  if (source.id === targetID) {
    return panes.map((pane) => (pane.id === targetID ? { ...pane, activeID: tabID } : pane))
  }
  if (!panes.some((pane) => pane.id === targetID)) return panes

  return panes
    .map((pane) => {
      if (pane.id === source.id) {
        const tabs = pane.tabs.filter((id) => id !== tabID)
        return {
          ...pane,
          tabs,
          activeID: pane.activeID === tabID ? (tabs[0] ?? null) : pane.activeID
        }
      }
      if (pane.id === targetID) {
        return {
          ...pane,
          tabs: pane.tabs.includes(tabID) ? pane.tabs : [...pane.tabs, tabID],
          activeID: tabID
        }
      }
      return pane
    })
    .filter((pane) => pane.tabs.length > 0 || pane.id === targetID)
}

/** Fold one pane's tabs into its nearest neighbour, keeping the processes. */
export function closePane(
  panes: PaneState[],
  paneID: string
): { panes: PaneState[]; targetID: string | null } {
  const index = panes.findIndex((pane) => pane.id === paneID)
  if (index < 0 || panes.length <= 1) return { panes, targetID: null }
  // The 2x2 grid is row-major, so pane 2's left neighbour is pane 1; the next
  // array entry (pane 3) sits diagonally. In a single column pane 1 is above.
  const target =
    panes.length === 4 && index === 1 ? panes[0] : (panes[index + 1] ?? panes[index - 1])
  const closing = panes[index]
  return {
    panes: panes
      .filter((pane) => pane.id !== paneID)
      .map((pane) =>
        pane.id === target.id
          ? {
              ...pane,
              tabs: [...pane.tabs, ...closing.tabs],
              activeID: pane.activeID ?? closing.tabs[0] ?? null
            }
          : pane
      ),
    targetID: target.id
  }
}

/** Assign a tab to a pane, creating a pane when the workspace has none. */
export function addTab(panes: PaneState[], paneID: string | null, tabID: string): PaneState[] {
  const target = focusedPane(panes, paneID)
  if (!target) return [{ id: newPaneID(), tabs: [tabID], activeID: tabID }]
  return panes.map((pane) =>
    pane.id === target.id
      ? {
          ...pane,
          tabs: pane.tabs.includes(tabID) ? pane.tabs : [...pane.tabs, tabID],
          activeID: tabID
        }
      : pane
  )
}

/** Add a pane that shows one new tab. */
export function addPane(panes: PaneState[], tabID: string): PaneState[] {
  return [...panes, { id: newPaneID(), tabs: [tabID], activeID: tabID }]
}

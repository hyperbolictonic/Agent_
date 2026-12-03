import type { RefObject } from 'react'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import type { TabAction } from './terminal-reducer'
import type { GroupColor, TabGroup } from './terminal-groups'
import type { TerminalActions } from './use-terminal-workspace'

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

/** Closing, renaming and colouring existing tabs and groups. */
export function useTabLifecycle(input: {
  tabs: TerminalTabInfo[]
  groups: TabGroup[]
  dispatch: (action: TabAction) => void
  exits: RefObject<Map<string, number>>
  focusEmptyRef: RefObject<boolean>
  setTabFocus: (next: (current: number) => number) => void
}): Pick<TerminalActions, 'close' | 'closeGroup' | 'rename' | 'renameGroup' | 'colorGroup'> {
  const { tabs, groups, dispatch, exits, focusEmptyRef, setTabFocus } = input

  const close = (id: string): void => {
    window.api.closeTerminal(id)
    exits.current.delete(id)
    focusEmptyRef.current = true
    setTabFocus((current) => current + 1)
    dispatch({ type: 'closed', id })
  }

  const closeGroup = (id: string): void => {
    const group = groups.find((candidate) => candidate.id === id)
    if (!group) return
    for (const tabID of group.tabs) {
      window.api.closeTerminal(tabID)
      exits.current.delete(tabID)
    }
    focusEmptyRef.current = true
    setTabFocus((current) => current + 1)
    dispatch({ type: 'closedGroup', id })
  }

  const rename = (id: string, title: string): void => {
    const clean = title.trim().slice(0, 48)
    if (!clean) return
    const previous = tabs.find((tab) => tab.id === id)?.title
    dispatch({ type: 'renamed', id, title: clean })
    window.api.renameTerminal({ id, title: clean }).catch((cause: unknown) => {
      if (previous) {
        dispatch({
          type: 'renameFailed',
          id,
          title: clean,
          previous,
          message: messageOf(cause)
        })
      } else {
        dispatch({ type: 'failed', message: messageOf(cause) })
      }
    })
  }

  const renameGroup = (id: string, name: string): void => {
    const clean = name.trim().slice(0, 32) || 'Group'
    dispatch({ type: 'renamedGroup', id, name: clean })
  }
  const colorGroup = (id: string, color: GroupColor): void =>
    dispatch({ type: 'coloredGroup', id, color })

  return { close, closeGroup, rename, renameGroup, colorGroup }
}

/** Moving tabs between groups and reordering the strip. */
export function useGroupMoves(input: {
  groups: TabGroup[]
  dispatch: (action: TabAction) => void
  setTabFocus: (next: (current: number) => number) => void
}): Pick<
  TerminalActions,
  'detachGroup' | 'detachTab' | 'detachTabs' | 'addToGroup' | 'groupTabs' | 'dropTabs' | 'reorder'
> {
  const { groups, dispatch, setTabFocus } = input

  const detachGroup = (id: string): void => {
    setTabFocus((current) => current + 1)
    dispatch({ type: 'detachedGroup', id })
  }
  const detachTab = (id: string): void => {
    setTabFocus((current) => current + 1)
    dispatch({ type: 'detachedTab', id })
  }
  const detachTabs = (ids: string[]): void => {
    if (!ids.length) return
    setTabFocus((current) => current + 1)
    dispatch({ type: 'detachedTabs', ids })
  }
  const addToGroup = (ids: string[], groupID: string): void => {
    if (!ids.length || !groups.some((candidate) => candidate.id === groupID)) return
    dispatch({ type: 'movedToGroup', ids, groupID })
    setTabFocus((current) => current + 1)
  }
  const groupTabs = (ids: string[]): void => {
    if (!ids.length) return
    dispatch({ type: 'grouped', ids, groupID: crypto.randomUUID() })
    setTabFocus((current) => current + 1)
  }
  const reorder = (draggedID: string, targetID: string, after: boolean): void => {
    dispatch({ type: 'reordered', draggedID, targetID, after })
  }
  const dropTabs = (ids: string[], targetID: string, after: boolean): void => {
    if (!ids.length || ids.includes(targetID)) return
    dispatch({ type: 'dropped', ids, targetID, after })
  }

  return {
    detachGroup,
    detachTab,
    detachTabs,
    addToGroup,
    groupTabs,
    dropTabs,
    reorder
  }
}

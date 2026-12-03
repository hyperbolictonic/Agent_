import type { GroupColor, SelectMode } from './terminal-groups'

/** Every command the terminal strip can run against a workspace. */
export interface TerminalActions {
  selectTab: (id: string, mode?: SelectMode) => void
  selectGroup: (id: string) => void
  /** Activate a pane's tab without pulling focus back to the strip. */
  focusPane: (id: string) => void
  createStandalone: () => void
  createChild: (groupID?: string) => void
  createGroup: () => void
  close: (id: string) => void
  rename: (id: string, title: string) => void
  renameGroup: (id: string, name: string) => void
  colorGroup: (id: string, color: GroupColor) => void
  detachGroup: (id: string) => void
  closeGroup: (id: string) => void
  detachTab: (id: string) => void
  detachTabs: (ids: string[]) => void
  addToGroup: (ids: string[], groupID: string) => void
  groupTabs: (ids: string[]) => void
  dropTabs: (ids: string[], targetID: string, after: boolean) => void
  reorder: (draggedID: string, targetID: string, after: boolean) => void
}

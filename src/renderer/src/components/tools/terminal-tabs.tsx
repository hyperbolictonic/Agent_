import { useRef, useState, type RefObject } from 'react'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import {
  MAX_GROUP_TABS,
  visibleItems,
  visibleTabs,
  type GroupColor,
  type SelectMode,
  type StripItem,
  type TabGroup
} from './terminal-groups'
import { TerminalGroupCloseDialog } from './terminal-group-close-dialog'
import { TerminalRenameInput } from './terminal-rename-input'
import { StripDock, StripItems } from './terminal-strip-items'
import { TerminalStripSurface } from './terminal-strip-surface'
import { TerminalTabPreview } from './terminal-tab-preview'
import { useTabFocus } from './use-tab-focus'
import { useTabOverflow, useTabWheel } from './use-tab-overflow'
import { useTabRename } from './use-tab-rename'
import { useTerminalPreview } from './use-terminal-preview'

interface TabKeyContext {
  ids: string[]
  groupIDs: Set<string>
  activeID: string | null
  onSelectTab: (id: string, mode: SelectMode) => void
  tabRefs: RefObject<Map<string, HTMLElement>>
}

/** Roving tab navigation; only events that start on a tab move the selection. */
function handleTabKeys(event: React.KeyboardEvent<HTMLDivElement>, context: TabKeyContext): void {
  if (!(event.target as HTMLElement).closest('[role="tab"]')) return
  const ids = context.ids
  if (ids.length === 0) return
  const index = context.activeID ? ids.indexOf(context.activeID) : -1
  let next: string | undefined
  if (event.key === 'ArrowRight') next = ids[(index + 1) % ids.length]
  else if (event.key === 'ArrowLeft') next = ids[(index - 1 + ids.length) % ids.length]
  else if (event.key === 'Home') next = ids[0]
  else if (event.key === 'End') next = ids[ids.length - 1]
  else return
  event.preventDefault()
  if (!next) return
  if (context.groupIDs.has(next)) {
    // Moving onto a chip only focuses it; Enter still expands or collapses it.
  } else if (next !== context.activeID || event.shiftKey) {
    context.onSelectTab(next, event.shiftKey ? 'range' : 'plain')
  }
  requestAnimationFrame(() => {
    const element = context.tabRefs.current.get(next)
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  })
}

/** The close dialog and its three callbacks. */
function GroupCloseHost({
  group,
  onDetach,
  onCloseAll,
  onDone
}: {
  group: TabGroup | null
  onDetach: (id: string) => void
  onCloseAll: (id: string) => void
  onDone: () => void
}): React.JSX.Element {
  return (
    <TerminalGroupCloseDialog
      group={group}
      onCancel={onDone}
      onDetach={() => {
        if (group) onDetach(group.id)
        onDone()
      }}
      onCloseAll={() => {
        if (group) onCloseAll(group.id)
        onDone()
      }}
    />
  )
}

interface StripController {
  viewport: RefObject<HTMLDivElement | null>
  content: RefObject<HTMLDivElement | null>
  tabRefs: RefObject<Map<string, HTMLElement>>
  setClosingID: (id: string | null) => void
  activeGroup: TabGroup | undefined
  groupFull: boolean
  visible: TerminalTabInfo[]
  activeID: string | null
  rename: ReturnType<typeof useTabRename>
  overflow: { left: boolean; right: boolean }
  nudge: (direction: -1 | 1) => void
  activeTab: TerminalTabInfo | null
  closing: TabGroup | null
  refFor: (id: string) => (element: HTMLElement | null) => void
}

function useStripController(input: {
  tabs: TerminalTabInfo[]
  groups: TabGroup[]
  strip: StripItem[]
  expandedGroupID: string | null
  activeID: string | null
  focusRequest: number
  onRenameTab: (id: string, title: string) => void
  onRenameGroup: (id: string, name: string) => void
}): StripController {
  const { tabs, groups, strip, expandedGroupID, activeID, focusRequest } = input
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const tabRefs = useRef(new Map<string, HTMLElement>())
  const [closingID, setClosingID] = useState<string | null>(null)
  const activeGroup =
    groups.find((group) => group.tabs.includes(activeID ?? '')) ??
    groups.find((group) => group.id === expandedGroupID)
  const groupFull = Boolean(activeGroup && activeGroup.tabs.length >= MAX_GROUP_TABS)
  const visible = visibleTabs(strip, groups, tabs, expandedGroupID)
  const rename = useTabRename(tabRefs, content, (id, title) => {
    if (groups.some((group) => group.id === id)) input.onRenameGroup(id, title)
    else input.onRenameTab(id, title)
  })
  const { overflow, nudge, width } = useTabOverflow(viewport, content, visible.length)
  useTabFocus(activeID, focusRequest, width, tabRefs)
  useTabWheel(viewport)
  const activeTab = tabs.find((tab) => tab.id === activeID) ?? null
  const closing = groups.find((group) => group.id === closingID) ?? null
  const refFor = (id: string) => (element: HTMLElement | null) => {
    if (element) tabRefs.current.set(id, element)
    else tabRefs.current.delete(id)
  }

  return {
    viewport,
    content,
    tabRefs,
    setClosingID,
    activeGroup,
    groupFull,
    visible,
    activeID,
    rename,
    overflow,
    nudge,
    activeTab,
    closing,
    refFor
  }
}

interface StripViewProps {
  controller: StripController
  tabs: TerminalTabInfo[]
  groups: TabGroup[]
  strip: StripItem[]
  expandedGroupID: string | null
  activeID: string | null
  selectedTabIDs: string[]
  unreadIDs: string[]
  merged: boolean
  onSelectTab: (id: string, mode: SelectMode) => void
  onSelectGroup: (id: string) => void
  onCreateStandalone: () => void
  onCreateChild: (groupID?: string) => void
  onCreateGroup: () => void
  onClose: (id: string) => void
  onColorGroup: (id: string, color: GroupColor) => void
  onDetachTab: (id: string) => void
  onDetachTabs: (ids: string[]) => void
  onAddToGroup: (ids: string[], groupID: string) => void
  onGroupSelection: (ids: string[]) => void
  onDropTabs: (ids: string[], targetID: string, after: boolean) => void
  onReorderGroup: (groupID: string, targetID: string, after: boolean) => void
  onRequestCloseGroup: (id: string) => void
}

/** Wire the strip's callbacks into the shape its items expect. */
function itemHandlers(input: {
  selection: string[]
  unread: string[]
  onSelectTab: (id: string, mode: SelectMode) => void
  onSelectGroup: (id: string) => void
  onClose: (id: string) => void
  onDetachTab: (id: string) => void
  onDetachTabs: (ids: string[]) => void
  onAddToGroup: (ids: string[], groupID: string) => void
  onGroupSelection: (ids: string[]) => void
  onDropTabs: (ids: string[], targetID: string, after: boolean) => void
  onReorderGroup: (groupID: string, targetID: string, after: boolean) => void
  onColorGroup: (id: string, color: GroupColor) => void
  onCreateChild: (groupID?: string) => void
  onRequestClose: (id: string) => void
}): React.ComponentProps<typeof StripItems>['handlers'] {
  return {
    selection: input.selection,
    unread: input.unread,
    onSelectTab: input.onSelectTab,
    onSelectGroup: input.onSelectGroup,
    onClose: input.onClose,
    onOpenTab: (id) => input.onSelectTab(id, 'plain'),
    onDetachTab: input.onDetachTab,
    onDetachTabs: input.onDetachTabs,
    onAddToGroup: input.onAddToGroup,
    onGroupTabs: input.onGroupSelection,
    onDropOnTab: input.onDropTabs,
    onDropOnGroup: input.onAddToGroup,
    onReorderGroup: input.onReorderGroup,
    onColorGroup: input.onColorGroup,
    onCreateChild: input.onCreateChild,
    onRequestClose: input.onRequestClose
  }
}

/** Announce a multi-tab selection to screen readers without visible noise. */
function SelectionStatus({ count }: { count: number }): React.JSX.Element | null {
  if (count < 2) return null
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {label('terminal.selectedTabs', { count })}
    </p>
  )
}

/** The scrolling tab area inside the strip frame. */
function StripScroller({
  controller,
  items,
  pointer,
  onSelectTab
}: {
  controller: StripController
  items: React.ComponentProps<typeof StripItems>
  pointer: ReturnType<typeof useTerminalPreview>['handlers']
  onSelectTab: (id: string, mode: SelectMode) => void
}): React.JSX.Element {
  const { viewport, content, tabRefs, rename, activeID } = controller
  const ids = visibleItems(items.strip, items.groups, items.expandedGroupID)
  const groupIDs = new Set(items.strip.flatMap((item) => (item.kind === 'group' ? [item.id] : [])))
  return (
    <div
      ref={viewport}
      className="scrollbar-none min-w-0 flex-1 overflow-x-auto px-0.5"
      {...pointer}
    >
      <div ref={content} className="relative w-max min-w-full">
        <div
          role="tablist"
          aria-orientation="horizontal"
          aria-label={label('terminal.views')}
          className="flex items-center gap-0.5"
          onKeyDown={(event) =>
            handleTabKeys(event, {
              ids,
              groupIDs,
              activeID,
              onSelectTab,
              tabRefs
            })
          }
        >
          <StripItems {...items} />
        </div>
        <TerminalRenameInput rename={rename} />
      </div>
    </div>
  )
}

/** The strip markup, separated from its controller for size. */
function StripView({
  controller,
  tabs,
  groups,
  strip,
  expandedGroupID,
  activeID,
  selectedTabIDs,
  unreadIDs,
  merged,
  onSelectTab,
  onSelectGroup,
  onCreateStandalone,
  onCreateChild,
  onCreateGroup,
  onClose,
  onColorGroup,
  onDetachTab,
  onDetachTabs,
  onAddToGroup,
  onGroupSelection,
  onDropTabs,
  onReorderGroup,
  onRequestCloseGroup
}: StripViewProps): React.JSX.Element {
  const { activeGroup, groupFull, rename, overflow, nudge, activeTab, refFor } = controller
  const preview = useTerminalPreview()

  return (
    <>
      <TerminalStripSurface merged={merged} onDetachTabs={onDetachTabs}>
        <SelectionStatus count={selectedTabIDs.length} />
        <StripScroller
          controller={controller}
          pointer={preview.handlers}
          onSelectTab={onSelectTab}
          items={{
            strip,
            groups,
            tabs,
            expandedGroupID,
            activeID,
            merged,
            refFor,
            rename,
            handlers: itemHandlers({
              selection: selectedTabIDs,
              unread: unreadIDs,
              onSelectTab,
              onSelectGroup,
              onClose,
              onDetachTab,
              onDetachTabs,
              onAddToGroup,
              onGroupSelection,
              onDropTabs,
              onReorderGroup,
              onColorGroup,
              onCreateChild,
              onRequestClose: onRequestCloseGroup
            })
          }}
        />
        <StripDock
          left={overflow.left}
          right={overflow.right}
          onNudge={nudge}
          hasGroup={Boolean(activeGroup)}
          groupFull={groupFull}
          activeTab={activeTab}
          onRename={rename.start}
          onClose={onClose}
          onCreateStandalone={onCreateStandalone}
          onCreateChild={() => onCreateChild()}
          onCreateGroup={onCreateGroup}
        />
      </TerminalStripSurface>
      <TerminalTabPreview preview={preview.preview} />
    </>
  )
}

/**
 * The shared strip of group chips, child tabs and standalone tabs.
 * @affordance terminal.tabs - Switch, reorder and group the terminal's tabs.
 */
export function TerminalTabs({
  tabs,
  groups,
  strip,
  expandedGroupID,
  activeID,
  selectedTabIDs,
  unreadIDs,
  focusRequest,
  merged,
  onSelectTab,
  onSelectGroup,
  onCreateStandalone,
  onCreateChild,
  onCreateGroup,
  onClose,
  onRenameTab,
  onRenameGroup,
  onColorGroup,
  onDetachGroup,
  onCloseGroup,
  onDetachTab,
  onDetachTabs,
  onAddToGroup,
  onGroupSelection,
  onDropTabs,
  onReorderGroup
}: {
  tabs: TerminalTabInfo[]
  groups: TabGroup[]
  strip: StripItem[]
  expandedGroupID: string | null
  activeID: string | null
  selectedTabIDs: string[]
  unreadIDs: string[]
  focusRequest: number
  merged: boolean
  onSelectTab: (id: string, mode: SelectMode) => void
  onSelectGroup: (id: string) => void
  onCreateStandalone: () => void
  onCreateChild: (groupID?: string) => void
  onCreateGroup: () => void
  onClose: (id: string) => void
  onRenameTab: (id: string, title: string) => void
  onRenameGroup: (id: string, name: string) => void
  onColorGroup: (id: string, color: GroupColor) => void
  onDetachGroup: (id: string) => void
  onCloseGroup: (id: string) => void
  onDetachTab: (id: string) => void
  onDetachTabs: (ids: string[]) => void
  onAddToGroup: (ids: string[], groupID: string) => void
  onGroupSelection: (ids: string[]) => void
  onDropTabs: (ids: string[], targetID: string, after: boolean) => void
  onReorderGroup: (groupID: string, targetID: string, after: boolean) => void
}): React.JSX.Element {
  const controller = useStripController({
    tabs,
    groups,
    strip,
    expandedGroupID,
    activeID,
    focusRequest,
    onRenameTab,
    onRenameGroup
  })

  return (
    <>
      <StripView
        controller={controller}
        tabs={tabs}
        groups={groups}
        strip={strip}
        expandedGroupID={expandedGroupID}
        activeID={activeID}
        selectedTabIDs={selectedTabIDs}
        unreadIDs={unreadIDs}
        merged={merged}
        onSelectTab={onSelectTab}
        onSelectGroup={onSelectGroup}
        onCreateStandalone={onCreateStandalone}
        onCreateChild={onCreateChild}
        onCreateGroup={onCreateGroup}
        onClose={onClose}
        onColorGroup={onColorGroup}
        onDetachTab={onDetachTab}
        onDetachTabs={onDetachTabs}
        onAddToGroup={onAddToGroup}
        onGroupSelection={onGroupSelection}
        onDropTabs={onDropTabs}
        onReorderGroup={onReorderGroup}
        onRequestCloseGroup={(id) => {
          const group = groups.find((candidate) => candidate.id === id)
          if (group && group.tabs.length === 0) onCloseGroup(id)
          else controller.setClosingID(id)
        }}
      />
      <GroupCloseHost
        group={controller.closing}
        onDetach={onDetachGroup}
        onCloseAll={onCloseGroup}
        onDone={() => controller.setClosingID(null)}
      />
    </>
  )
}

import { useState } from 'react'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { cn } from 'cn'
import { GROUP_DRAG_TYPE, dragIDsFor, readGroupDrag, readTabDrag } from './terminal-drag'
import {
  MAX_GROUP_TABS,
  type GroupColor,
  type SelectMode,
  type StripItem,
  type TabGroup
} from './terminal-groups'
import { TerminalGroupTab } from './terminal-group-tab'
import { TerminalNewTab } from './terminal-new-tab'
import { TerminalTab } from './terminal-tab'
import { TerminalTabMenu } from './terminal-tab-menu'
import { TerminalTabOverflow } from './terminal-tab-overflow'
import { TerminalTabRemotes } from './terminal-tab-remotes'
import { useTabRename } from './use-tab-rename'

/** Everything a strip item needs to pick, drag, drop and act on tabs. */
interface StripHandlers {
  selection: string[]
  unread: string[]
  onSelectTab: (id: string, mode: SelectMode) => void
  onSelectGroup: (id: string) => void
  onClose: (id: string) => void
  onOpenTab: (id: string) => void
  onDetachTab: (id: string) => void
  onDetachTabs: (ids: string[]) => void
  onAddToGroup: (ids: string[], groupID: string) => void
  onGroupTabs: (ids: string[]) => void
  onDropOnTab: (ids: string[], targetID: string, after: boolean) => void
  onDropOnGroup: (ids: string[], groupID: string) => void
  onReorderGroup: (groupID: string, targetID: string, after: boolean) => void
  onColorGroup: (id: string, color: GroupColor) => void
  onCreateChild: (groupID?: string) => void
  onRequestClose: (id: string) => void
}

/** One tab with its menu and drop behaviour, shared by children and standalone tabs. */
function TabItem({
  tab,
  active,
  editing,
  merged,
  ownerID,
  groups,
  handlers,
  tabRef,
  rename
}: {
  tab: TerminalTabInfo
  active: boolean
  editing: boolean
  merged: boolean
  ownerID: string | null
  groups: TabGroup[]
  handlers: StripHandlers
  tabRef: (element: HTMLElement | null) => void
  rename: ReturnType<typeof useTabRename>
}): React.JSX.Element {
  const selected = handlers.selection.includes(tab.id)
  const owner = ownerID ? groups.find((group) => group.id === ownerID) : undefined
  return (
    <TerminalTabMenu
      title={tab.title}
      selection={selected ? handlers.selection : [tab.id]}
      groups={groups}
      ownerID={ownerID}
      onOpen={() => {
        if (!selected) handlers.onOpenTab(tab.id)
      }}
      onDetach={handlers.onDetachTabs}
      onAddToGroup={handlers.onAddToGroup}
      onGroupSelection={handlers.onGroupTabs}
      onClose={handlers.onClose}
    >
      <TerminalTab
        tab={tab}
        active={active}
        selected={selected}
        editing={editing}
        merged={merged}
        dragIDs={dragIDsFor(tab.id, handlers.selection)}
        groupColor={owner?.color ?? null}
        unread={handlers.unread.includes(tab.id)}
        tabRef={tabRef}
        onSelect={handlers.onSelectTab}
        onClose={handlers.onClose}
        onStartRename={rename.start}
        onDropTabs={(ids, after) => handlers.onDropOnTab(ids, tab.id, after)}
      />
    </TerminalTabMenu>
  )
}

/** A group chip plus its visible child tabs when expanded. */
function GroupEntry({
  group,
  tabs,
  strip,
  expanded,
  activeID,
  merged,
  groups,
  handlers,
  refFor,
  rename
}: {
  group: TabGroup
  tabs: TerminalTabInfo[]
  strip: StripItem[]
  expanded: boolean
  activeID: string | null
  merged: boolean
  groups: TabGroup[]
  handlers: StripHandlers
  refFor: (id: string) => (element: HTMLElement | null) => void
  rename: ReturnType<typeof useTabRename>
}): React.JSX.Element {
  const [over, setOver] = useState(false)
  const index = strip.findIndex((item) => item.kind === 'group' && item.id === group.id)
  const previous = index > 0 ? strip[index - 1] : null
  const next = index >= 0 && index < strip.length - 1 ? strip[index + 1] : null
  const full = group.tabs.length >= MAX_GROUP_TABS

  return (
    <>
      <div
        data-preview-id={group.activeTabID ?? undefined}
        data-preview-title={group.name}
        className={cn('relative flex shrink-0 items-center', over && 'ring-1 ring-foreground/40')}
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData(GROUP_DRAG_TYPE, group.id)
          event.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(event) => {
          const reordering = event.dataTransfer.types.includes(GROUP_DRAG_TYPE)
          if (!reordering && full) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setOver(false)
          const box = event.currentTarget.getBoundingClientRect()
          const after = event.clientX >= box.left + box.width / 2
          const groupID = readGroupDrag(event.dataTransfer)
          const ids = readTabDrag(event.dataTransfer)
          if (groupID) handlers.onReorderGroup(groupID, group.id, after)
          else if (ids.length) handlers.onDropOnGroup(ids, group.id)
        }}
      >
        <TerminalGroupTab
          group={group}
          expanded={expanded}
          tabRef={refFor(group.id)}
          onSelect={() => handlers.onSelectGroup(group.id)}
          onStartRename={rename.start}
          onColor={handlers.onColorGroup}
          onNewChild={() => handlers.onCreateChild(group.id)}
          onRequestClose={() => handlers.onRequestClose(group.id)}
          onMove={(direction) => {
            const target = direction < 0 ? previous : next
            if (target) handlers.onReorderGroup(group.id, target.id, direction > 0)
          }}
          canMoveLeft={Boolean(previous)}
          canMoveRight={Boolean(next)}
          unread={group.tabs.some((id) => handlers.unread.includes(id))}
        />
      </div>
      {expanded
        ? group.tabs.map((id) => {
            const tab = tabs.find((candidate) => candidate.id === id)
            if (!tab) return null
            return (
              <TabItem
                key={tab.id}
                tab={tab}
                active={tab.id === activeID}
                editing={rename.editingID === tab.id}
                merged={merged}
                ownerID={group.id}
                groups={groups}
                handlers={handlers}
                tabRef={refFor(tab.id)}
                rename={rename}
              />
            )
          })
        : null}
    </>
  )
}

interface StripItemsProps {
  strip: StripItem[]
  groups: TabGroup[]
  tabs: TerminalTabInfo[]
  expandedGroupID: string | null
  activeID: string | null
  merged: boolean
  handlers: StripHandlers
  refFor: (id: string) => (element: HTMLElement | null) => void
  rename: ReturnType<typeof useTabRename>
}

/** The top-level strip items in order. */
export function StripItems({
  strip,
  groups,
  tabs,
  expandedGroupID,
  activeID,
  merged,
  handlers,
  refFor,
  rename
}: StripItemsProps): React.JSX.Element {
  return (
    <>
      {strip.map((item) => {
        if (item.kind === 'tab') {
          const tab = tabs.find((candidate) => candidate.id === item.id)
          if (!tab) return null
          return (
            <TabItem
              key={tab.id}
              tab={tab}
              active={tab.id === activeID}
              editing={rename.editingID === tab.id}
              merged={merged}
              ownerID={null}
              groups={groups}
              handlers={handlers}
              tabRef={refFor(tab.id)}
              rename={rename}
            />
          )
        }
        const group = groups.find((candidate) => candidate.id === item.id)
        if (!group) return null
        return (
          <GroupEntry
            key={group.id}
            group={group}
            tabs={tabs}
            strip={strip}
            expanded={expandedGroupID === group.id}
            activeID={activeID}
            merged={merged}
            groups={groups}
            handlers={handlers}
            refFor={refFor}
            rename={rename}
          />
        )
      })}
    </>
  )
}

/** The right-hand dock: overflow, the + menu and the active tab remotes. */
export function StripDock({
  left,
  right,
  onNudge,
  hasGroup,
  groupFull,
  activeTab,
  onRename,
  onClose,
  onCreateStandalone,
  onCreateChild,
  onCreateGroup
}: {
  left: boolean
  right: boolean
  onNudge: (direction: -1 | 1) => void
  hasGroup: boolean
  groupFull: boolean
  activeTab: TerminalTabInfo | null
  onRename: (id: string, title: string) => void
  onClose: (id: string) => void
  onCreateStandalone: () => void
  onCreateChild: () => void
  onCreateGroup: () => void
}): React.JSX.Element {
  return (
    <>
      <TerminalTabOverflow left={left} right={right} onNudge={onNudge} />
      <TerminalNewTab
        hasGroup={hasGroup}
        groupFull={groupFull}
        onCreateStandalone={onCreateStandalone}
        onCreateChild={onCreateChild}
        onCreateGroup={onCreateGroup}
      />
      <TerminalTabRemotes activeTab={activeTab} onRename={onRename} onClose={onClose} />
    </>
  )
}

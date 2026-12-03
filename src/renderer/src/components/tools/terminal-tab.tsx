import { TerminalIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { TAB_DRAG_TYPE } from './terminal-drag'
import { GROUP_TAB_TINT, groupColorStyle } from './terminal-group-colors'
import type { GroupColor, SelectMode } from './terminal-groups'
import { insetRing } from './terminal-focus'
import { useTabDrop } from './use-tab-drop'

/** The pointer-only close target; the accessible close lives in the strip remotes. */
function TabClose({
  tab,
  active,
  onClose
}: {
  tab: TerminalTabInfo
  active: boolean
  onClose: (id: string) => void
}): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      title={label('terminal.closeTab', { title: tab.title })}
      onClick={() => onClose(tab.id)}
      onMouseDown={(event) => event.preventDefault()}
      className={cn(
        'relative z-10 mr-1 grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground hover:bg-background/60 hover:text-foreground',
        active
          ? ''
          : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
      )}
    >
      <XIcon className="size-3" />
    </span>
  )
}

/** The tab shell: the active tab, the group tint, the selection tint or the resting tab. */
function shellClass(
  active: boolean,
  selected: boolean,
  merged: boolean,
  groupColor: GroupColor | null
): string {
  if (groupColor) {
    const tint = active ? GROUP_TAB_TINT.active : GROUP_TAB_TINT.idle
    return cn(
      tint,
      active && merged && 'border-b-0',
      // Selection stays visible on a grouped tab without fighting the group tint.
      selected &&
        !active &&
        'shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_45%,transparent)]'
    )
  }
  if (active) return cn('border-border/70 bg-background', merged && 'border-b-0')
  if (selected) return 'border-foreground/30 bg-accent/60'
  return 'border-border/40 bg-muted/70 group-hover:bg-muted'
}

/** The tab's label, exited marker and click/keyboard behaviour. */
function TabFace({
  tab,
  active,
  selected,
  unread,
  editing,
  dragIDs,
  tabRef,
  onSelect,
  onClose,
  onStartRename
}: {
  tab: TerminalTabInfo
  active: boolean
  selected: boolean
  unread: boolean
  editing: boolean
  dragIDs: string[]
  tabRef: (element: HTMLElement | null) => void
  onSelect: (id: string, mode: SelectMode) => void
  onClose: (id: string) => void
  onStartRename: (id: string, title: string) => void
}): React.JSX.Element {
  const modeOf = (event: React.MouseEvent | React.KeyboardEvent): SelectMode =>
    event.shiftKey ? 'range' : event.metaKey || event.ctrlKey ? 'toggle' : 'plain'
  return (
    <div
      ref={tabRef}
      role="tab"
      id={`terminal-tab-${tab.id}`}
      aria-selected={active}
      data-selected={selected}
      aria-controls={active ? `terminal-panel-${tab.id}` : undefined}
      aria-label={tab.exited ? label('terminal.tabExited', { title: tab.title }) : tab.title}
      aria-keyshortcuts="F2 Delete"
      title={tab.exited ? label('terminal.tabExited', { title: tab.title }) : tab.title}
      tabIndex={active ? 0 : -1}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(TAB_DRAG_TYPE, JSON.stringify(dragIDs))
        event.dataTransfer.setData('text/plain', dragIDs.join('\n'))
        event.dataTransfer.effectAllowed = 'move'
      }}
      className={cn(
        'relative z-10 flex h-full min-w-0 flex-1 cursor-default items-center gap-1 rounded-sm pr-1 pl-2 text-[10.5px] leading-[14px] outline-none',
        active ? 'font-medium' : 'group-hover:text-foreground',
        insetRing
      )}
      onClick={(event) => onSelect(tab.id, modeOf(event))}
      onKeyDown={(event) => {
        if (event.key === 'F2') {
          event.preventDefault()
          onStartRename(tab.id, tab.title)
        } else if (event.key === 'Delete') {
          event.preventDefault()
          onClose(tab.id)
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(tab.id, modeOf(event))
        }
      }}
    >
      <span
        className={cn('min-w-0 flex-1 truncate', editing && 'invisible')}
        onDoubleClick={() => onStartRename(tab.id, tab.title)}
      >
        {tab.title}
      </span>
      {unread && !editing ? (
        <TerminalIcon
          aria-hidden="true"
          className="size-3 shrink-0 animate-pulse text-primary motion-reduce:animate-none"
        />
      ) : null}
      {tab.exited && !editing ? (
        <span aria-hidden="true" className="size-[5px] shrink-0 rounded-full bg-muted-foreground" />
      ) : null}
    </div>
  )
}

/** One closed or open terminal tab; the editor is a sibling of the tablist. */
export function TerminalTab({
  tab,
  active,
  selected,
  unread,
  editing,
  merged,
  dragIDs,
  groupColor,
  tabRef,
  onSelect,
  onClose,
  onStartRename,
  onDropTabs
}: {
  tab: TerminalTabInfo
  active: boolean
  /** Picked for a group action; shown with a tinted shell. */
  selected: boolean
  /** Produced output while another group was on screen. */
  unread: boolean
  editing: boolean
  merged: boolean
  /** The ids to carry when this tab starts a drag. */
  dragIDs: string[]
  /** The owning group's colour, tinting the tab shell; null for standalone tabs. */
  groupColor: GroupColor | null
  tabRef: (element: HTMLElement | null) => void
  onSelect: (id: string, mode: SelectMode) => void
  onClose: (id: string) => void
  onStartRename: (id: string, title: string) => void
  /** Drop another drag on this tab; `after` is true on the right half. */
  onDropTabs: (ids: string[], after: boolean) => void
}): React.JSX.Element {
  const drop = useTabDrop(onDropTabs)
  return (
    <div
      role="presentation"
      data-preview-id={tab.id}
      data-preview-title={tab.title}
      style={groupColor ? groupColorStyle(groupColor) : undefined}
      className={cn(
        'group relative flex h-6 min-w-20 max-w-40 shrink-0 items-center',
        active || selected ? 'text-foreground' : 'text-muted-foreground'
      )}
      {...drop.handlers}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 -skew-x-[9deg] rounded-t-[4px] border transition-colors duration-150 motion-reduce:transition-none',
          shellClass(active, selected, merged, groupColor)
        )}
      />
      {drop.side ? (
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-y-0 z-20 w-0.5 bg-foreground',
            drop.side === 'after' ? 'right-0' : 'left-0'
          )}
        />
      ) : null}
      <TabFace
        tab={tab}
        active={active}
        selected={selected}
        unread={unread}
        editing={editing}
        dragIDs={dragIDs}
        tabRef={tabRef}
        onSelect={onSelect}
        onClose={onClose}
        onStartRename={onStartRename}
      />
      <TabClose tab={tab} active={active} onClose={onClose} />
    </div>
  )
}

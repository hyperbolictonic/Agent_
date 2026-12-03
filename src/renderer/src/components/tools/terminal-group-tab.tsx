import { ChevronDownIcon, ChevronRightIcon, EllipsisIcon, TerminalIcon } from 'lucide-react'
import { cn } from 'cn'
import { ColorPicker } from '@/components/common'
import { AGENT_BACKGROUND_COLORS } from '@/lib/agent-icons'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { label } from '../../../../shared/labels'
import { MAX_GROUP_TABS, type GroupColor, type TabGroup } from './terminal-groups'
import { GROUP_CHIP_TINT, GROUP_COLOR_DOT, groupColorStyle } from './terminal-group-colors'
import { insetRing } from './terminal-focus'

/** The group chip's actions: rename, colour, move, new child, close. */
function GroupMenu({
  group,
  full,
  canMoveLeft,
  canMoveRight,
  onStartRename,
  onColor,
  onMove,
  onNewChild,
  onRequestClose
}: {
  group: TabGroup
  full: boolean
  canMoveLeft: boolean
  canMoveRight: boolean
  onStartRename: () => void
  onColor: (id: string, color: GroupColor) => void
  onMove: (direction: -1 | 1) => void
  onNewChild: () => void
  onRequestClose: () => void
}): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label('terminal.groupMenuNamed', { name: group.name })}
        title={label('terminal.groupMenuNamed', { name: group.name })}
        className={cn(
          'relative z-10 grid size-5 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-background/60 hover:text-foreground',
          insetRing
        )}
      >
        <EllipsisIcon className="size-3" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={onStartRename}>{label('terminal.renameGroup')}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{label('terminal.changeColor')}</DropdownMenuLabel>
          <div className="px-1.5 pb-1.5">
            <ColorPicker
              value={group.color}
              onChange={(color) => {
                if (color) onColor(group.id, color)
              }}
              presets={AGENT_BACKGROUND_COLORS}
              ariaLabel={label('terminal.changeColor')}
            />
          </div>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!canMoveLeft} onClick={() => onMove(-1)}>
          {label('terminal.moveGroupLeft')}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!canMoveRight} onClick={() => onMove(1)}>
          {label('terminal.moveGroupRight')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={full} onClick={onNewChild}>
          {full ? label('terminal.groupFull') : label('terminal.newTabInGroup')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onRequestClose}>{label('terminal.closeGroup')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One named, coloured group chip with its actions. */
export function TerminalGroupTab({
  group,
  expanded,
  tabRef,
  onSelect,
  onStartRename,
  onColor,
  onNewChild,
  onRequestClose,
  onMove,
  canMoveLeft,
  canMoveRight,
  unread
}: {
  group: TabGroup
  expanded: boolean
  tabRef: (element: HTMLElement | null) => void
  onSelect: (id: string) => void
  onStartRename: (id: string, name: string) => void
  onColor: (id: string, color: GroupColor) => void
  onNewChild: () => void
  onRequestClose: () => void
  onMove: (direction: -1 | 1) => void
  canMoveLeft: boolean
  canMoveRight: boolean
  /** A child produced output while another group was on screen. */
  unread: boolean
}): React.JSX.Element {
  const full = group.tabs.length >= MAX_GROUP_TABS
  const name = label(expanded ? 'terminal.groupExpanded' : 'terminal.groupCollapsed', {
    name: group.name,
    count: group.tabs.length
  })

  return (
    <div
      role="presentation"
      style={groupColorStyle(group.color)}
      className={cn(
        'group relative flex h-6 min-w-20 max-w-44 shrink-0 items-center',
        expanded ? 'text-foreground' : 'text-muted-foreground'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 -skew-x-[9deg] rounded-t-[4px] border transition-colors duration-150 motion-reduce:transition-none',
          expanded ? cn('border-border/70 bg-background', 'border-b-0') : GROUP_CHIP_TINT
        )}
      />
      <button
        ref={tabRef}
        type="button"
        role="tab"
        aria-selected={expanded}
        tabIndex={expanded ? -1 : 0}
        aria-label={name}
        title={name}
        onClick={() => onSelect(group.id)}
        onDoubleClick={() => onStartRename(group.id, group.name)}
        onKeyDown={(event) => {
          if (event.key === 'F2') {
            event.preventDefault()
            onStartRename(group.id, group.name)
          }
        }}
        className={cn(
          'relative z-10 flex h-full min-w-0 flex-1 items-center gap-1 rounded-sm pr-0.5 pl-2 text-[10.5px] leading-[14px] outline-none',
          expanded && 'font-medium',
          insetRing
        )}
      >
        <span
          aria-hidden="true"
          className={cn('size-1.5 shrink-0 rounded-full', GROUP_COLOR_DOT)}
        />
        <span className="min-w-0 truncate">{group.name}</span>
        <span aria-hidden="true" className="grid size-3 shrink-0 place-items-center">
          {unread ? (
            <TerminalIcon className="size-3 animate-pulse text-primary motion-reduce:animate-none" />
          ) : null}
        </span>
        <span className="shrink-0 rounded-full bg-foreground/15 px-1 text-[9px] leading-3 tabular-nums text-muted-foreground">
          {group.tabs.length}
        </span>
        {expanded ? (
          <ChevronDownIcon className="size-3 shrink-0" />
        ) : (
          <ChevronRightIcon className="size-3 shrink-0" />
        )}
      </button>
      <GroupMenu
        group={group}
        full={full}
        canMoveLeft={canMoveLeft}
        canMoveRight={canMoveRight}
        onStartRename={() => onStartRename(group.id, group.name)}
        onColor={onColor}
        onMove={onMove}
        onNewChild={onNewChild}
        onRequestClose={onRequestClose}
      />
    </div>
  )
}

import { EllipsisIcon } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { focusRing } from './terminal-focus'
import type { PaneState } from './terminal-panes'

/** Split, move, and close actions for one pane; the non-drag path. */
export function TerminalPaneMenu({
  pane,
  panes,
  tabs,
  canSplit,
  onSplit,
  onMoveTab,
  onClosePane
}: {
  pane: PaneState
  panes: PaneState[]
  tabs: TerminalTabInfo[]
  canSplit: boolean
  onSplit: () => void
  onMoveTab: (id: string, paneID: string) => void
  onClosePane: (id: string) => void
}): React.JSX.Element {
  const active = tabs.find((tab) => tab.id === pane.activeID)
  const titleOf = (item: PaneState): string =>
    tabs.find((tab) => tab.id === item.activeID)?.title ?? label('terminal.noTab')
  const others = panes
    .map((item, index) => ({ pane: item, number: index + 1 }))
    .filter((item) => item.pane.id !== pane.id)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label('terminal.paneMenu')}
        title={label('terminal.splitHint')}
        className={cn(
          'grid size-6 shrink-0 place-items-center rounded-[min(var(--radius-md),10px)] text-muted-foreground outline-none hover:bg-muted hover:text-foreground',
          focusRing
        )}
      >
        <EllipsisIcon className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          disabled={!canSplit}
          onClick={onSplit}
          title={canSplit ? label('terminal.splitHint') : label('terminal.maxPanes')}
        >
          {canSplit ? label('terminal.splitPane') : label('terminal.maxPanes')}
        </DropdownMenuItem>
        {others.map(({ pane: other, number }) => (
          <DropdownMenuItem
            key={other.id}
            disabled={!active}
            onClick={() => active && onMoveTab(active.id, other.id)}
          >
            <span>{label('terminal.moveToPane', { number })}</span>
            <span className="ml-1 max-w-24 truncate text-muted-foreground">{titleOf(other)}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={panes.length <= 1} onClick={() => onClosePane(pane.id)}>
          {label('terminal.closePane')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

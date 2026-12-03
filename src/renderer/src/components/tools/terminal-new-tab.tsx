import { PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { label } from '../../../../shared/labels'
import { focusRing } from './terminal-focus'

/** The black, left-slanted plus chip; opens the terminal creation menu. */
export function TerminalNewTab({
  hasGroup,
  groupFull,
  onCreateStandalone,
  onCreateChild,
  onCreateGroup
}: {
  hasGroup: boolean
  groupFull: boolean
  onCreateStandalone: () => void
  onCreateChild: () => void
  onCreateGroup: () => void
}): React.JSX.Element {
  return (
    <div className="group relative -mr-2 ml-1 h-6 w-10 shrink-0">
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-border/40 [clip-path:polygon(6px_0,100%_0,100%_100%,0_100%)]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-px bg-background [clip-path:polygon(5px_0,100%_0,100%_100%,0_100%)]"
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={label('terminal.newTab')}
          title={label('terminal.newTab')}
          className={cn(
            'relative z-10 grid size-full place-items-center rounded-sm text-muted-foreground hover:text-foreground',
            focusRing
          )}
        >
          <PlusIcon className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={onCreateStandalone}>
            {label('terminal.newTab')}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!hasGroup || groupFull}
            onClick={onCreateChild}
            title={groupFull ? label('terminal.groupFull') : undefined}
          >
            {groupFull ? label('terminal.groupFull') : label('terminal.newTabInGroup')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onCreateGroup}>{label('terminal.newGroup')}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

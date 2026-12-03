import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { insetRing } from './terminal-focus'

/** Pointer affordance for a strip that scrolls without a visible scrollbar. */
export function TerminalTabOverflow({
  left,
  right,
  onNudge
}: {
  left: boolean
  right: boolean
  onNudge: (direction: -1 | 1) => void
}): React.JSX.Element | null {
  if (!left && !right) return null

  const className = cn(
    'grid size-6 place-items-center rounded-sm text-muted-foreground enabled:hover:bg-muted/70 enabled:hover:text-foreground disabled:opacity-30',
    insetRing
  )

  return (
    <div className="ml-1 flex shrink-0 items-center">
      <button
        type="button"
        aria-label={label('terminal.scrollLeft')}
        title={label('terminal.scrollLeft')}
        disabled={!left}
        onClick={() => onNudge(-1)}
        className={className}
      >
        <ChevronLeftIcon className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={label('terminal.scrollRight')}
        title={label('terminal.scrollRight')}
        disabled={!right}
        onClick={() => onNudge(1)}
        className={className}
      >
        <ChevronRightIcon className="size-3.5" />
      </button>
    </div>
  )
}

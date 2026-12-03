import { PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { focusRing } from './terminal-focus'

/** The black, left-slanted chip docked at the strip's end. */
export function TerminalNewTab({ onCreate }: { onCreate: () => void }): React.JSX.Element {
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
      <button
        type="button"
        aria-label={label('terminal.newTab')}
        title={label('terminal.newTab')}
        onClick={onCreate}
        className={cn(
          'relative z-10 grid size-full place-items-center rounded-sm text-muted-foreground hover:text-foreground',
          focusRing
        )}
      >
        <PlusIcon className="size-3.5" />
      </button>
    </div>
  )
}

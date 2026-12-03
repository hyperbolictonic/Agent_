import { useLayoutEffect, useRef, useState } from 'react'
import { FolderOpenIcon, FolderPlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { label } from '../../../../shared/labels'
import { focusRing } from './terminal-focus'

/** The folder button: reveals or hides the working directory. */
function PathToggle({
  show,
  onToggle
}: {
  show: boolean
  onToggle: () => void
}): React.JSX.Element {
  const action = label(show ? 'terminal.hideWorkingDirectory' : 'terminal.showWorkingDirectory')

  return (
    <Tooltip>
      <TooltipTrigger
        delay={500}
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={action}
            aria-pressed={show}
            onClick={onToggle}
            className="shrink-0 cursor-pointer aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-border/70"
          >
            {show ? <FolderOpenIcon /> : <FolderPlusIcon />}
          </Button>
        }
      />
      <TooltipContent side="bottom">{action}</TooltipContent>
    </Tooltip>
  )
}

/** The cwd text, its full-path tooltip, or the compact placeholder. */
function PathValue({ cwd, compact }: { cwd?: string; compact: boolean }): React.JSX.Element {
  if (!cwd) {
    return (
      <span className="block min-w-0 truncate text-[11px] text-muted-foreground">
        {label('terminal.opening')}
      </span>
    )
  }
  if (compact) {
    return (
      <span aria-hidden="true" className="invisible block min-w-0 truncate text-[11px]">
        {cwd}
      </span>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger
        delay={500}
        render={
          <span
            tabIndex={0}
            className={cn(
              'block min-w-0 cursor-default truncate rounded-sm text-[11px] text-muted-foreground',
              focusRing
            )}
          >
            {cwd}
          </span>
        }
      />
      <TooltipContent
        side="bottom"
        className="max-w-[min(20rem,calc(100vw-16px))] break-all whitespace-normal"
      >
        {cwd}
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * The working-directory toggle and the full-path tooltip. The path eases open
 * and the bar gives it the room; it hides when less than 32px remains.
 * @primitive The path control inside a terminal bar; the panel owns the surface.
 */
export function TerminalPath({
  cwd,
  show,
  onToggle
}: {
  cwd?: string
  show: boolean
  onToggle: () => void
}): React.JSX.Element {
  const room = useRef<HTMLDivElement>(null)
  const [compact, setCompact] = useState(false)

  useLayoutEffect(() => {
    const element = room.current
    if (!show || !element) return
    const measure = (): void => setCompact(element.clientWidth < 32)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [show, cwd])

  return (
    <>
      <PathToggle show={show} onToggle={onToggle} />
      <div
        inert={!show}
        className={cn(
          'grid min-w-0 items-center transition-[grid-template-columns,opacity] duration-200 ease-out motion-reduce:transition-none',
          show ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0'
        )}
      >
        <div ref={room} className="flex min-w-0 items-center overflow-hidden">
          <PathValue cwd={cwd} compact={compact} />
        </div>
      </div>
    </>
  )
}

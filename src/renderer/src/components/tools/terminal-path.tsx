import { useLayoutEffect, useRef, useState } from 'react'
import { FolderIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { label } from '../../../../shared/labels'
import { useLayoutStore } from '@/stores/layout-store'
import { focusRing } from './terminal-focus'

/** The folder button: reveals the action and the full path in a tooltip. */
function PathToggle({
  show,
  cwd,
  onToggle
}: {
  show: boolean
  cwd?: string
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
            aria-description={cwd}
            onClick={onToggle}
            className="aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-border/70"
          >
            <FolderIcon />
          </Button>
        }
      />
      <TooltipContent
        side="bottom"
        className="max-w-[min(20rem,calc(100vw-16px))] flex-col items-start whitespace-normal"
      >
        <span className="block">{action}</span>
        {cwd ? <span className="mt-0.5 block break-all text-background/80">{cwd}</span> : null}
      </TooltipContent>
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
 * The working-directory toggle and the full-path tooltip. The path hides when
 * the bar leaves less than 32px for it, without changing the saved preference.
 * @primitive The path control inside a terminal bar; the panel owns the surface.
 */
export function TerminalPath({ cwd }: { cwd?: string }): React.JSX.Element {
  const show = useLayoutStore((state) => state.terminalShowCwd)
  const setShow = useLayoutStore((state) => state.setTerminalShowCwd)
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
      <PathToggle show={show} cwd={cwd} onToggle={() => setShow(!show)} />
      {show ? (
        <div ref={room} className="flex min-w-0 flex-1 items-center">
          <PathValue cwd={cwd} compact={compact} />
        </div>
      ) : null}
    </>
  )
}

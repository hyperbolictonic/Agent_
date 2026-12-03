import { ClipboardPasteIcon, CopyIcon, EraserIcon, RotateCcwIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { label } from '../../../../shared/labels'
import { focusRing } from './terminal-focus'
import { TerminalPath } from './terminal-path'

/** The screen controls one tab's bar can offer. */
export interface TerminalScreenActions {
  onCopy: () => void
  onPaste: () => void
  onClear: () => void
  onRestart: () => void
}

/** Split a numbered terminal name so the number survives truncation. */
function titleParts(title: string): { base: string; suffix: string } {
  const match = /^(.*?)(\s+\d+)$/.exec(title)
  return match ? { base: match[1], suffix: match[2] } : { base: title, suffix: '' }
}

/** One terminal bar: session name, working directory, and screen controls. */
export function TerminalToolbar({
  title,
  cwd,
  controls,
  compactTitle = false
}: {
  /** The session name shown in the bar. */
  title?: string
  cwd?: string
  controls?: TerminalScreenActions
  /** True in a split grid, where the title must leave room for the path. */
  compactTitle?: boolean
}): React.JSX.Element {
  const actions = controls
    ? [
        { id: 'copy', name: label('terminal.copy'), icon: CopyIcon, run: controls.onCopy },
        {
          id: 'paste',
          name: label('terminal.paste'),
          icon: ClipboardPasteIcon,
          run: controls.onPaste
        },
        { id: 'clear', name: label('terminal.clear'), icon: EraserIcon, run: controls.onClear },
        {
          id: 'restart',
          name: label('terminal.restart'),
          icon: RotateCcwIcon,
          run: controls.onRestart
        }
      ]
    : []
  const name = titleParts(title ?? '')
  const tight = compactTitle

  return (
    <div className="flex h-7 shrink-0 items-center gap-1 border-b border-border/60 bg-background px-2">
      {title ? (
        <Tooltip>
          <TooltipTrigger
            delay={500}
            render={
              <span
                tabIndex={0}
                className={cn(
                  'flex min-w-0 items-center rounded-sm text-left text-[10.5px] leading-[14px]',
                  tight ? 'max-w-16' : 'max-w-40',
                  focusRing
                )}
              >
                <span className="min-w-0 truncate">{name.base}</span>
                {name.suffix ? (
                  <span className="shrink-0 whitespace-pre">{name.suffix}</span>
                ) : null}
              </span>
            }
          />
          <TooltipContent side="bottom" className="max-w-[min(20rem,calc(100vw-16px))] break-words">
            {title}
          </TooltipContent>
        </Tooltip>
      ) : null}
      {controls ? <TerminalPath cwd={cwd} /> : null}
      <div
        role="group"
        aria-label={label('terminal.controls')}
        className="ml-auto flex shrink-0 items-center"
      >
        {actions.map(({ id, name, icon: Icon, run }) => (
          <Button
            key={id}
            variant="ghost"
            size="icon-xs"
            aria-label={name}
            title={name}
            onClick={run}
          >
            <Icon />
          </Button>
        ))}
      </div>
    </div>
  )
}

import type { ReactNode } from 'react'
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

/** One terminal bar: session name, working directory, and screen controls. */
export function TerminalToolbar({
  title,
  cwd,
  controls,
  paneActions
}: {
  /** The session name; omitted in single-pane mode where the tab already names it. */
  title?: string
  cwd?: string
  controls?: TerminalScreenActions
  /** Split and pane-menu controls, supplied only in split mode. */
  paneActions?: ReactNode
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

  return (
    <div className="flex h-7 shrink-0 items-center gap-1 border-b border-border/60 bg-background px-2">
      {title ? (
        <Tooltip>
          <TooltipTrigger
            delay={500}
            render={
              <span
                dir="rtl"
                tabIndex={0}
                className={cn(
                  'min-w-0 max-w-16 truncate rounded-sm text-left text-[10.5px] leading-[14px]',
                  focusRing
                )}
              >
                <bdi dir="ltr">{title}</bdi>
              </span>
            }
          />
          <TooltipContent className="max-w-[min(20rem,calc(100vw-16px))] break-words">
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
        {paneActions}
      </div>
    </div>
  )
}

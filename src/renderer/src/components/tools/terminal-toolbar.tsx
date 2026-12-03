import { ClipboardPasteIcon, CopyIcon, EraserIcon, RotateCcwIcon, SearchIcon } from 'lucide-react'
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

/** The optional find toggle and its second row, owned by the terminal view. */
export interface TerminalToolbarFind {
  open: boolean
  /** False until the screen has output or scrollback to search. */
  disabled: boolean
  onToggle: () => void
  /** The find row, rendered beneath the controls while open. */
  bar: React.ReactNode
}

/** Split a numbered terminal name so the number survives truncation. */
function titleParts(title: string): { base: string; suffix: string } {
  const match = /^(.*?)(\s+\d+)$/.exec(title)
  return match ? { base: match[1], suffix: match[2] } : { base: title, suffix: '' }
}

/** The session name with its tooltip; truncation never overflows the row. */
function ToolbarTitle({
  title,
  name,
  tight,
  showCwd
}: {
  title: string
  name: { base: string; suffix: string }
  tight: boolean
  showCwd: boolean
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger
        delay={500}
        render={
          <span
            tabIndex={0}
            className={cn(
              'flex min-w-0 items-center overflow-hidden rounded-sm text-left text-[10.5px] leading-[14px] transition-[max-width] duration-200 ease-out motion-reduce:transition-none',
              showCwd
                ? tight
                  ? 'max-w-12 shrink-0'
                  : 'max-w-24 shrink-0'
                : tight
                  ? 'max-w-32'
                  : 'max-w-[28rem]',
              focusRing
            )}
          >
            <span className="min-w-0 truncate">{name.base}</span>
            {name.suffix ? <span className="shrink-0 whitespace-pre">{name.suffix}</span> : null}
          </span>
        }
      />
      <TooltipContent side="bottom" className="max-w-[min(20rem,calc(100vw-16px))] break-words">
        {title}
      </TooltipContent>
    </Tooltip>
  )
}

/** One terminal bar: session name, working directory, and screen controls. */
export function TerminalToolbar({
  title,
  cwd,
  controls,
  compactTitle = false,
  showCwd,
  onToggleCwd,
  find
}: {
  /** The session name shown in the bar. */
  title?: string
  cwd?: string
  controls?: TerminalScreenActions
  /** True in a split grid, where the title must leave room for the path. */
  compactTitle?: boolean
  /** Whether this bar shows its working directory. */
  showCwd: boolean
  onToggleCwd: () => void
  find?: TerminalToolbarFind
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
    <div className="flex shrink-0 flex-col border-b border-border/60 bg-background">
      <div className="flex h-7 min-w-0 items-center gap-1 px-2">
        {title ? <ToolbarTitle title={title} name={name} tight={tight} showCwd={showCwd} /> : null}
        {controls ? <TerminalPath cwd={cwd} show={showCwd} onToggle={onToggleCwd} /> : null}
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
          {find ? (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={label('terminal.find')}
              title={label('terminal.find')}
              aria-expanded={find.open}
              disabled={find.disabled}
              onClick={find.onToggle}
            >
              <SearchIcon />
            </Button>
          ) : null}
        </div>
      </div>
      {find?.open ? find.bar : null}
    </div>
  )
}

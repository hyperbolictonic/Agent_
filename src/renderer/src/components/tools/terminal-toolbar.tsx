import { ClipboardPasteIcon, CopyIcon, EraserIcon, RotateCcwIcon, TerminalIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { label } from '../../../../shared/labels'

/** The active shell's cwd and the four quiet screen controls. */
export function TerminalToolbar({
  cwd,
  onCopy,
  onPaste,
  onClear,
  onRestart
}: {
  cwd: string | undefined
  onCopy: () => void
  onPaste: () => void
  onClear: () => void
  onRestart: () => void
}): React.JSX.Element {
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border/60 px-2">
      <TerminalIcon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground" title={cwd}>
        {cwd ?? label('terminal.opening')}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label('terminal.copy')}
        title={label('terminal.copy')}
        onClick={onCopy}
      >
        <CopyIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label('terminal.paste')}
        title={label('terminal.paste')}
        onClick={onPaste}
      >
        <ClipboardPasteIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label('terminal.clear')}
        title={label('terminal.clear')}
        onClick={onClear}
      >
        <EraserIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label('terminal.restart')}
        title={label('terminal.restart')}
        onClick={onRestart}
      >
        <RotateCcwIcon />
      </Button>
    </div>
  )
}

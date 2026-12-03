import { Button } from '@/components/ui/button'
import { label } from '../../../../shared/labels'

/** The quiet strip shown when the shell has ended, with a way to restart. */
export function TerminalExitBanner({
  code,
  onRestart
}: {
  code: number | null
  onRestart: () => void
}): React.JSX.Element {
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 border-t border-border/60 bg-muted/90 px-3 py-1.5 text-[11px] text-muted-foreground">
      <span>{label('terminal.exited', { code: code ?? 0 })}</span>
      <Button variant="ghost" size="sm" onClick={onRestart}>
        {label('terminal.restart')}
      </Button>
    </div>
  )
}

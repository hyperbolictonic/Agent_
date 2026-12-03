import { Columns2Icon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { label } from '../../../../shared/labels'

/** Add another pane; disabled once the workspace has four. */
export function TerminalSplitButton({
  canSplit,
  onSplit,
  className
}: {
  canSplit: boolean
  onSplit: () => void
  className?: string
}): React.JSX.Element {
  const name = canSplit ? label('terminal.splitPane') : label('terminal.maxPanes')
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      className={cn('shrink-0', className)}
      disabled={!canSplit}
      aria-label={name}
      title={name}
      onClick={onSplit}
    >
      <Columns2Icon />
    </Button>
  )
}

import { Columns2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { label } from '../../../../shared/labels'

/** Add another pane; disabled once the workspace has four. */
export function TerminalSplitButton({
  canSplit,
  onSplit
}: {
  canSplit: boolean
  onSplit: () => void
}): React.JSX.Element {
  const name = canSplit ? label('terminal.splitPane') : label('terminal.maxPanes')
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      className="ml-1 shrink-0"
      disabled={!canSplit}
      aria-label={name}
      title={name}
      onClick={onSplit}
    >
      <Columns2Icon />
    </Button>
  )
}

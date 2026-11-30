import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'

/** Empty state for the sessions navigator, with a way out of active filters. */
export function SessionEmptyState({
  filtering,
  onClear
}: {
  filtering: boolean
  onClear: () => void
}): React.JSX.Element {
  if (!filtering) return <HintText>{label('sessions.empty')}</HintText>

  return (
    <HintText>
      <span className="flex flex-wrap items-center gap-1">
        {label('sessions.noMatch')}
        <Button variant="link" size="xs" className="h-auto px-0" onClick={onClear}>
          {label('sessions.clearFilters')}
        </Button>
      </span>
    </HintText>
  )
}

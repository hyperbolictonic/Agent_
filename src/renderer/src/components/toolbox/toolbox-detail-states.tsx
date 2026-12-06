import { ArrowLeftIcon } from 'lucide-react'
import { HintText, MetaText, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'

/** The copy one detail pane uses for the shared loading and failure states. */
export interface ToolboxDetailStatesCopy {
  loading: string
  missing: string
  missingAction: string
  unreadable: string
  retry: string
}

/** The loading, missing and unreadable states both detail panes show. */
export function ToolboxDetailStates({
  loading,
  error,
  errorMessage,
  labels,
  onRefresh,
  onRetry
}: {
  loading: boolean
  error: 'missing' | 'unreadable' | null
  errorMessage: string | null
  labels: ToolboxDetailStatesCopy
  onRefresh: () => void
  onRetry: () => void
}): React.JSX.Element {
  if (loading) {
    return (
      <div role="status">
        <MetaText>{labels.loading}</MetaText>
      </div>
    )
  }
  if (error === 'missing') {
    return (
      <Stack gap={2}>
        <HintText tone="danger" className="break-words p-0">
          {labels.missing}
        </HintText>
        <Button variant="outline" size="sm" className="w-fit" onClick={onRefresh}>
          {labels.missingAction}
        </Button>
      </Stack>
    )
  }
  if (error !== 'unreadable') return <></>
  return (
    <div role="alert">
      <Stack gap={2}>
        <HintText tone="danger" className="break-words p-0">
          {labels.unreadable}
        </HintText>
        {errorMessage ? (
          <HintText tone="danger" className="break-words p-0">
            {errorMessage}
          </HintText>
        ) : null}
        <Button variant="outline" size="sm" className="w-fit" onClick={onRetry}>
          {labels.retry}
        </Button>
      </Stack>
    </div>
  )
}

/** The narrow-width Back control that returns from a detail pane to its list. */
export function ToolboxDetailBack({
  text,
  onBack
}: {
  text: string
  onBack: () => void
}): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center px-6 pt-4 @min-[860px]:hidden">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeftIcon />
        {text}
      </Button>
    </div>
  )
}

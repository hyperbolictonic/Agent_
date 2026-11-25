import { Alert, AlertDescription } from '@/components/ui/alert'

/** Show the last prompt error above the composer. */
export function ComposerError({
  message,
  onDismiss
}: {
  message: string
  onDismiss: () => void
}): React.JSX.Element {
  return (
    <Alert variant="destructive" className="py-2">
      <AlertDescription className="flex items-start justify-between gap-3">
        <span className="min-w-0 wrap-break-word">{message}</span>
        <button
          className="shrink-0 text-xs underline underline-offset-4"
          onClick={onDismiss}
          type="button"
        >
          Dismiss
        </button>
      </AlertDescription>
    </Alert>
  )
}

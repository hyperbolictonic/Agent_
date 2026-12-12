import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

/**
 * Dialog chrome for "name it, then create it" flows.
 * Enter submits from a text field; the caller owns the field state.
 * @primitive Shared dialog chrome for name-then-create forms.
 */
export function CreateDialog({
  open,
  onOpenChange,
  title,
  description,
  submitDisabled,
  submitLabel,
  submitHint,
  submitFormNoValidate = false,
  dismissDisabled = false,
  backLabel,
  onBack,
  onSubmit,
  contentClassName,
  children
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  submitDisabled: boolean
  submitLabel?: string
  /** Why submit is disabled, shown next to the footer actions. */
  submitHint?: string | null
  /** Skip the browser's own validation so the caller's checks own it. */
  submitFormNoValidate?: boolean
  /** Keeps the dialog open while a save is in flight: no cancel, no close, no Escape. */
  dismissDisabled?: boolean
  /** Label for the footer's back action; defaults to "Back". */
  backLabel?: string
  /** Adds a footer back action, for a wizard step that can be left. */
  onBack?: () => void
  onSubmit: () => void | Promise<void>
  contentClassName?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={!dismissDisabled}
        className={cn(
          'flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden p-0',
          contentClassName
        )}
      >
        <form
          className="flex min-h-0 flex-1 flex-col"
          noValidate={submitFormNoValidate}
          onSubmit={(event) => {
            event.preventDefault()
            if (!submitDisabled) void onSubmit()
          }}
        >
          <DialogHeader className="shrink-0 px-4 pt-4 pb-2 pe-10">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
          <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none border-t bg-muted px-4 py-3">
            {onBack ? (
              <Button
                type="button"
                variant="ghost"
                className="me-auto"
                disabled={dismissDisabled}
                onClick={onBack}
              >
                {backLabel ?? label('common.back')}
              </Button>
            ) : null}
            {submitHint ? (
              <p className={cn('self-center text-xs text-muted-foreground', !onBack && 'me-auto')}>
                {submitHint}
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              disabled={dismissDisabled}
              onClick={() => onOpenChange(false)}
            >
              {label('common.cancel')}
            </Button>
            <Button type="submit" disabled={submitDisabled} formNoValidate={submitFormNoValidate}>
              {submitLabel ?? label('common.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

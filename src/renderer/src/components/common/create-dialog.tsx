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
  onSubmit: () => void | Promise<void>
  contentClassName?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={contentClassName}>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!submitDisabled) void onSubmit()
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children}
          <DialogFooter className="sticky bottom-0 z-10 bg-muted">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {label('common.cancel')}
            </Button>
            <Button type="submit" disabled={submitDisabled}>
              {submitLabel ?? label('common.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

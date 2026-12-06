import { Button } from '@/components/ui/button'
import { HintText } from '@/components/common'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

/** Confirm a destructive or discard action without leaving the current panel.  * @primitive Shared yes/no confirmation dialog.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  pending = false,
  confirmDisabled = false,
  error = null,
  children,
  onConfirm,
  onOpenChange
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
  destructive?: boolean
  /** While a confirm request is in flight neither button can submit again. */
  pending?: boolean
  /**
   * A precondition is still being checked, or failed: the confirm action is
   * blocked while Cancel stays available so the dialog can still be left.
   */
  confirmDisabled?: boolean
  /** A named failure shown inside the dialog; it stays open on failure. */
  error?: string | null
  /** Extra choices rendered above the actions. */
  children?: React.ReactNode
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        {error ? (
          <div role="alert">
            <HintText tone="danger" className="p-0">
              {error}
            </HintText>
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            disabled={pending || confirmDisabled}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

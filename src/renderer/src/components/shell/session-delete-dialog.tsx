import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useAppStore } from '@/stores/app-store'
import type { SessionSummary } from '../../../../shared/types'

/** Confirm and delete a session.  * @surface session.delete - Confirm deleting a session.
 */
export function SessionDeleteDialog({
  session,
  open,
  onOpenChange
}: {
  session: SessionSummary
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const removeSession = useAppStore((state) => state.removeSession)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete session?</DialogTitle>
          <DialogDescription>
            This removes “{session.title}” and its transcript. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onOpenChange(false)
              void removeSession(session.id)
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

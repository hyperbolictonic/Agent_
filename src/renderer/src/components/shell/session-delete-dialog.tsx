import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { label } from '../../../../shared/labels'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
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
  const chat = useChatStore((state) => state.chats.find((item) => item.sessionID === session.id))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete session?</DialogTitle>
          <DialogDescription>
            This removes “{session.title}” and its transcript. This cannot be undone.
            {chat ? (
              <span className="mt-2 block">
                {chat.projectID
                  ? label('sessions.deleteProjectHint')
                  : label('sessions.deleteChatHint')}
              </span>
            ) : null}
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

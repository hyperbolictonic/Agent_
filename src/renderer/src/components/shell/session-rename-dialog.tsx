import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAppStore } from '@/stores/app-store'
import type { SessionSummary } from '../../../../shared/types'

/** Edit a session's title in a dialog.  * @surface session.rename - Rename a session.
 */
export function SessionRenameDialog({
  session,
  open,
  onOpenChange
}: {
  session: SessionSummary
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const renameSession = useAppStore((state) => state.renameSession)
  const [title, setTitle] = useState(session.title)

  const change = (next: boolean): void => {
    if (next) setTitle(session.title)
    onOpenChange(next)
  }

  const save = async (): Promise<void> => {
    const value = title.trim()
    if (!value) return
    await renameSession(session.id, value)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename session</DialogTitle>
          <DialogDescription>
            Use a short name that helps you find this conversation later.
          </DialogDescription>
        </DialogHeader>
        <Input
          aria-label="Session title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void save()
          }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={!title.trim()}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

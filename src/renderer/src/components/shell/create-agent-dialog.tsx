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

/** Create a new agent with its own workspace. */
export function CreateAgentDialog({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const createBot = useAppStore((state) => state.createBot)
  const [name, setName] = useState('')

  const change = (next: boolean): void => {
    if (!next) setName('')
    onOpenChange(next)
  }

  const save = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    await createBot(value)
    setName('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New agent</DialogTitle>
          <DialogDescription>
            Each agent gets its own workspace, instructions, and session history.
          </DialogDescription>
        </DialogHeader>
        <Input
          aria-label="Agent name"
          value={name}
          placeholder="Research assistant"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void save()
          }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={!name.trim()}>
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

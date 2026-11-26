import { useState } from 'react'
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
          <DialogTitle>{label('agents.create.title')}</DialogTitle>
          <DialogDescription>{label('agents.create.description')}</DialogDescription>
        </DialogHeader>
        <Input
          aria-label={label('agents.create.name')}
          value={name}
          placeholder="Research assistant"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void save()
          }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {label('common.cancel')}
          </Button>
          <Button onClick={() => void save()} disabled={!name.trim()}>
            {label('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

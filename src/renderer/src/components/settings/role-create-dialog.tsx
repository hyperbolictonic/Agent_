import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { AgentRole } from '../../../../shared/types'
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
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

/** Name a new role, then hand it to the editor. */
export function RoleCreateDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (role: AgentRole) => void
}): React.JSX.Element {
  const createRole = useAgentSettingsStore((state) => state.createRole)
  const [name, setName] = useState('')

  const change = (next: boolean): void => {
    if (!next) setName('')
    onOpenChange(next)
  }

  const create = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    const role = await createRole({ name: value, iconRole: 'personal-assistant' })
    if (!role) return
    change(false)
    onCreated(role)
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label('roles.create.title')}</DialogTitle>
          <DialogDescription>{label('roles.create.description')}</DialogDescription>
        </DialogHeader>
        <Input
          aria-label={label('roles.create.name')}
          value={name}
          placeholder={label('roles.namePlaceholder')}
          autoFocus
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void create()
          }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => change(false)}>
            {label('common.cancel')}
          </Button>
          <Button onClick={() => void create()} disabled={!name.trim()}>
            {label('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { AgentRole } from '../../../../shared/types'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

/**
 * Name a new role, then hand it to the editor.
 * @chrome form - Name a new role before its icon and instructions are edited.
 * @surface role.create - Name a new role before editing it.
 */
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
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('roles.create.title')}
      description={label('roles.create.description')}
      submitDisabled={!name.trim()}
      onSubmit={create}
    >
      <Input
        aria-label={label('roles.create.name')}
        value={name}
        placeholder={label('roles.namePlaceholder')}
        autoFocus
        onChange={(event) => setName(event.target.value)}
      />
    </CreateDialog>
  )
}

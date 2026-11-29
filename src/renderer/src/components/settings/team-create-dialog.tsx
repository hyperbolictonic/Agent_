import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Team } from '../../../../shared/team-types'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useTeamStore } from '@/stores/team-store'

/**
 * Name a new team, then hand it to the editor.
 * @surface team.create - Name a new team before choosing its roster and brief.
 */
export function TeamCreateDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (team: Team) => void
}): React.JSX.Element {
  const createTeam = useTeamStore((state) => state.create)
  const [name, setName] = useState('')

  const change = (next: boolean): void => {
    if (!next) setName('')
    onOpenChange(next)
  }

  const create = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    const team = await createTeam({ name: value })
    if (!team) return
    change(false)
    onCreated(team)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('teams.create.title')}
      description={label('teams.create.description')}
      submitDisabled={name.trim() === ''}
      onSubmit={create}
    >
      <Input
        aria-label={label('teams.name')}
        placeholder={label('teams.namePlaceholder')}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
    </CreateDialog>
  )
}

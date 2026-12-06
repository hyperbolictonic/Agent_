import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Team, TeamMember } from '../../../../shared/team-types'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useTeamStore } from '@/stores/team-store'

/** Values a caller can prefill when saving an existing roster as a team. */
export interface TeamSeed {
  name?: string
  brief?: string
  members?: TeamMember[]
}

/**
 * Name a new team, then hand it to the editor. A seed turns it into "save this
 * roster as a team" without a second dialog.
 * @chrome form - Name a new team before its roster and brief are chosen.
 * @surface team.create - Name a new team before choosing its roster and brief.
 */
export function TeamCreateDialog({
  open,
  onOpenChange,
  onCreated,
  seed
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (team: Team) => void
  seed?: TeamSeed
}): React.JSX.Element {
  const createTeam = useTeamStore((state) => state.create)
  const initial = seed?.name ?? ''
  const [name, setName] = useState(initial)

  const change = (next: boolean): void => {
    if (!next) setName(initial)
    onOpenChange(next)
  }

  const create = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    const team = await createTeam({ name: value, brief: seed?.brief, members: seed?.members })
    if (!team) return
    change(false)
    onCreated(team)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label(seed ? 'teams.save.title' : 'teams.create.title')}
      description={label(seed ? 'teams.save.description' : 'teams.create.description')}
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

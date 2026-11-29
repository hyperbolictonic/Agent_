import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Team } from '../../../../shared/team-types'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useAppStore } from '@/stores/app-store'
import { useTeamStore } from '@/stores/team-store'
import { LeaderPicker } from './team-fields'

const NO_LEADER = 'none'

/** Create a team, optionally with a leader as its first member. */
export function TeamCreateDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (team: Team) => void
}): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const createTeam = useTeamStore((state) => state.createTeam)
  const [name, setName] = useState('')
  const [leaderID, setLeaderID] = useState(NO_LEADER)

  const change = (next: boolean): void => {
    if (!next) {
      setName('')
      setLeaderID(NO_LEADER)
    }
    onOpenChange(next)
  }

  const create = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    const leader = leaderID === NO_LEADER ? null : leaderID
    const team = await createTeam({
      name: value,
      leaderID: leader,
      memberIDs: leader ? [leader] : []
    })
    if (team) onCreated?.(team)
    change(false)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('teams.create.title')}
      description={label('teams.create.description')}
      submitDisabled={!name.trim()}
      onSubmit={create}
    >
      <Input
        aria-label={label('teams.create.name')}
        placeholder={label('teams.create.name')}
        value={name}
        autoFocus
        onChange={(event) => setName(event.target.value)}
      />
      <LeaderPicker
        bots={bots}
        leaderID={leaderID === NO_LEADER ? null : leaderID}
        onChange={setLeaderID}
      />
    </CreateDialog>
  )
}

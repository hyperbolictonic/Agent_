import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useTeamStore } from '@/stores/team-store'

/** Create a mission from a team's workflow. */
export function MissionCreateDialog({
  teamID,
  open,
  onOpenChange
}: {
  teamID: string
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const createMission = useTeamStore((state) => state.createMission)
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')

  const change = (next: boolean): void => {
    if (!next) {
      setTitle('')
      setGoal('')
    }
    onOpenChange(next)
  }

  const create = async (): Promise<void> => {
    const value = title.trim()
    if (!value) return
    await createMission({ teamID, title: value, goal })
    change(false)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('missions.create.title')}
      description={label('missions.create.description')}
      submitDisabled={!title.trim()}
      onSubmit={create}
      contentClassName="sm:max-w-lg"
    >
      <Input
        aria-label={label('missions.create.name')}
        placeholder={label('missions.create.name')}
        value={title}
        autoFocus
        onChange={(event) => setTitle(event.target.value)}
      />
      <Textarea
        aria-label={label('missions.create.goal')}
        placeholder={label('missions.create.goalPlaceholder')}
        value={goal}
        rows={3}
        onChange={(event) => setGoal(event.target.value)}
      />
    </CreateDialog>
  )
}

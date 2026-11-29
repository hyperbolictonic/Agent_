import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Room } from '../../../../shared/team-types'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useAppStore } from '@/stores/app-store'
import { useTeamStore } from '@/stores/team-store'

/**
 * Name a room on create, or rename an existing one.
 * Mount with a `key` per room so the field starts from that room's name.
 */
export function RoomNameDialog({
  open,
  onOpenChange,
  teamID,
  room
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  teamID: string
  room?: Room | null
}): React.JSX.Element {
  const createRoom = useTeamStore((state) => state.createRoom)
  const renameRoom = useTeamStore((state) => state.renameRoom)
  const openSession = useAppStore((state) => state.openSession)
  const [name, setName] = useState(room?.name ?? '')

  const submit = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    if (room) {
      await renameRoom({ id: room.id, name: value })
    } else {
      const created = await createRoom({ teamID, name: value })
      if (created) void openSession(created.session, { keepView: true })
    }
    setName('')
    onOpenChange(false)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={onOpenChange}
      title={label(room ? 'rooms.rename.title' : 'rooms.create.title')}
      description={label(room ? 'rooms.rename.description' : 'rooms.create.description')}
      submitDisabled={!name.trim()}
      submitLabel={label(room ? 'rooms.rename.save' : 'common.create')}
      onSubmit={submit}
    >
      <Input
        aria-label={label('rooms.name')}
        placeholder={label('rooms.namePlaceholder')}
        value={name}
        autoFocus
        onChange={(event) => setName(event.target.value)}
      />
    </CreateDialog>
  )
}

import { ArrowLeftIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Room, Team } from '../../../../shared/team-types'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { PageColumn, Title } from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { useTeamStore } from '@/stores/team-store'
import { ChatPane } from '@/components/chat/chat-pane'
import { RoomNameDialog } from './room-name-dialog'

function RoomHeader({
  room,
  team,
  lead,
  onBack,
  onRename,
  onDelete
}: {
  room: Room
  team: Team
  lead?: Bot
  onBack: () => void
  onRename: () => void
  onDelete: () => void
}): React.JSX.Element {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border/60 px-4">
      <Button type="button" variant="ghost" size="sm" className="-ms-2" onClick={onBack}>
        <ArrowLeftIcon />
        {label('rooms.back')}
      </Button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <AgentAvatar name={room.name} color={lead?.color ?? '#818cf8'} />
        <div className="min-w-0">
          <Title as="h1" truncate>
            {room.name}
          </Title>
          <p className="truncate text-[11px] leading-4 text-muted-foreground">
            {team.name} · {lead ? label('rooms.lead', { name: lead.name }) : label('rooms.noLead')}
          </p>
        </div>
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={onRename}>
        <PencilIcon />
        {label('rooms.rename')}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={onDelete}
      >
        <Trash2Icon />
        {label('rooms.delete')}
      </Button>
    </header>
  )
}

/** Talk with a team's lead; the transcript is the room's session. */
export function RoomView({
  room,
  team,
  bots,
  onBack
}: {
  room: Room
  team: Team
  bots: Bot[]
  onBack: () => void
}): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const openSession = useAppStore((state) => state.openSession)
  const removeRoom = useTeamStore((state) => state.removeRoom)
  const [renaming, setRenaming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const lead = bots.find((bot) => bot.id === room.botID)

  useEffect(() => {
    if (!room.sessionID || activeSessionID === room.sessionID) return
    void openSession(
      {
        id: room.sessionID,
        botID: room.botID,
        title: room.name,
        createdAt: room.createdAt,
        updatedAt: room.updatedAt
      },
      { keepView: true }
    )
  }, [room, activeSessionID, openSession])

  const remove = async (): Promise<void> => {
    setDeleting(false)
    await removeRoom(room.id)
    onBack()
  }

  return (
    <PageColumn>
      <RoomHeader
        room={room}
        team={team}
        lead={lead}
        onBack={onBack}
        onRename={() => setRenaming(true)}
        onDelete={() => setDeleting(true)}
      />
      {activeSessionID === room.sessionID ? <ChatPane /> : <div className="flex-1" />}

      <RoomNameDialog open={renaming} onOpenChange={setRenaming} teamID={room.teamID} room={room} />
      <ConfirmDialog
        open={deleting}
        title={label('rooms.delete')}
        description={label('rooms.deleteConfirm')}
        confirmLabel={label('rooms.delete')}
        cancelLabel={label('common.cancel')}
        destructive
        onConfirm={() => void remove()}
        onOpenChange={setDeleting}
      />
    </PageColumn>
  )
}

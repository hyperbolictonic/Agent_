import { label } from '../../../../shared/labels'
import { MetaText } from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { SessionSummary } from '../../../../shared/types'

/**
 * Confirm deleting a session, naming the transcript that goes with it and what
 * happens to a chat's workspace.
 * @chrome confirm - Confirm deleting a session before its transcript is removed.
 * @surface session.delete - Confirm deleting a session.
 */
export function SessionDeleteDialog({
  session,
  open,
  onOpenChange
}: {
  session: SessionSummary
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const removeSession = useAppStore((state) => state.removeSession)
  const chat = useChatStore((state) => state.chats.find((item) => item.sessionID === session.id))

  return (
    <ConfirmDialog
      open={open}
      title={label('sessions.delete.title')}
      description={label('sessions.delete.description', { title: session.title })}
      confirmLabel={label('sessions.delete.confirm')}
      cancelLabel={label('common.cancel')}
      destructive
      onOpenChange={onOpenChange}
      onConfirm={() => {
        onOpenChange(false)
        void removeSession(session.id)
      }}
    >
      {chat ? (
        <MetaText as="p">
          {chat.projectID ? label('sessions.deleteProjectHint') : label('sessions.deleteChatHint')}
        </MetaText>
      ) : null}
    </ConfirmDialog>
  )
}

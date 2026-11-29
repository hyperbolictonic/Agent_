import { label } from '../../../../shared/labels'
import type { Chat } from '../../../../shared/chat-types'
import { MetaText } from '@/components/common'

/** Participants, spend mode, and actions for the chat the active session belongs to. */
export function ChatParticipants({
  chat,
  action
}: {
  chat: Chat
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 px-4 py-2">
      <MetaText className="me-1">{label('chat.participants')}</MetaText>
      {chat.participants.map((participant) => (
        <span
          key={participant.handle}
          className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground"
        >
          @{participant.handle}
          {participant.spendMode === 'paid' ? ` · ${label('chat.spend.paid')}` : ''}
        </span>
      ))}
      {action ? <div className="ms-auto flex items-center">{action}</div> : null}
    </div>
  )
}

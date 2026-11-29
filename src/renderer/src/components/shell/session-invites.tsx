import { label } from '../../../../shared/labels'
import { FieldLabel, MetaText, Row, ToggleSwitch } from '@/components/common'
import { ChatParticipantPicker, type ChatCandidate } from './chat-participant-picker'

/** Optional invitees and their per-agent spend mode, under the host picker. */
export function SessionInvites({
  invites,
  invited,
  paid,
  hostPaid,
  onToggle,
  onTogglePaid,
  onHostPaid
}: {
  invites: ChatCandidate[]
  invited: Set<string>
  paid: Set<string>
  hostPaid: boolean
  onToggle: (key: string) => void
  onTogglePaid: (key: string) => void
  onHostPaid: (paid: boolean) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
      <div className="flex items-center justify-between gap-3">
        <FieldLabel as="h3">{label('sessions.new.invite')}</FieldLabel>
        <Row>
          <MetaText>{label('sessions.new.hostPaid')}</MetaText>
          <ToggleSwitch
            checked={hostPaid}
            labelText={label('sessions.new.hostPaid')}
            onChange={() => onHostPaid(!hostPaid)}
          />
        </Row>
      </div>
      <ChatParticipantPicker
        candidates={invites}
        selected={invited}
        paid={paid}
        onToggle={onToggle}
        onTogglePaid={onTogglePaid}
      />
      <MetaText as="p">{label('sessions.new.inviteHint')}</MetaText>
    </div>
  )
}

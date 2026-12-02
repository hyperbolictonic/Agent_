import { label } from '../../../../shared/labels'
import { MetaText, ToggleSwitch } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from '@/components/ui/item'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import type { ChatCandidate } from './chat-candidates'

/** One roster line: identity, an optional detail line, controls, and trailing actions. */
export function ParticipantRow({
  candidate,
  detail,
  controls,
  size = 'sm',
  children
}: {
  candidate: ChatCandidate
  detail?: React.ReactNode
  controls?: React.ReactNode
  size?: 'sm' | 'default'
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <Item variant="muted" size="sm" className="flex-nowrap items-center gap-3">
      <ItemMedia>
        <AgentAvatar
          name={candidate.name}
          color={candidate.color}
          src={candidate.src}
          background={candidate.background}
          badge={candidate.badge}
          size={size}
        />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-1.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <ItemTitle className="truncate">{candidate.name}</ItemTitle>
          {detail ? <MetaText className="truncate">{detail}</MetaText> : null}
        </span>
        {controls}
      </ItemContent>
      {children ? <ItemActions>{children}</ItemActions> : null}
    </Item>
  )
}

function CandidateRow({
  candidate,
  selected,
  paid,
  host,
  showPaid,
  readOnly,
  onToggle,
  onTogglePaid,
  onSetHost
}: {
  candidate: ChatCandidate
  selected: boolean
  paid: boolean
  host: boolean
  showPaid: boolean
  readOnly: boolean
  onToggle: () => void
  onTogglePaid: () => void
  onSetHost?: () => void
}): React.JSX.Element {
  const canHost = candidate.kind === 'agent' && selected

  return (
    <ParticipantRow candidate={candidate}>
      {host ? (
        <span className="rounded-full border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">
          {label('chat.host')}
        </span>
      ) : canHost && onSetHost ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label={label('chat.makeHost', { name: candidate.name })}
          onClick={onSetHost}
        >
          {label('chat.setHost')}
        </Button>
      ) : null}
      {showPaid && candidate.kind === 'agent' && selected ? (
        readOnly ? (
          paid ? (
            <span className="text-[11px] text-muted-foreground">{label('chat.spend.paid')}</span>
          ) : null
        ) : (
          <ToggleSwitch
            checked={paid}
            labelText={label('chat.participantPaid', { name: candidate.name })}
            onChange={onTogglePaid}
          />
        )
      ) : null}
      {readOnly ? null : (
        <ToggleSwitch
          checked={selected}
          labelText={label('chat.participantToggle', { name: candidate.name })}
          onChange={onToggle}
        />
      )}
    </ParticipantRow>
  )
}

/** Conversation roster: app agents and OpenCode agents, one paid slot per agent. */
export function ChatParticipantPicker({
  candidates,
  selected,
  paid,
  hostKey,
  showPaid = true,
  readOnly = false,
  onToggle,
  onTogglePaid,
  onSetHost
}: {
  candidates: ChatCandidate[]
  selected: Set<string>
  paid: Set<string>
  hostKey?: string | null
  showPaid?: boolean
  readOnly?: boolean
  onToggle: (key: string) => void
  onTogglePaid: (key: string) => void
  onSetHost?: (key: string) => void
}): React.JSX.Element {
  const visible = readOnly
    ? candidates.filter((candidate) => selected.has(candidate.key))
    : candidates
  const appAgents = visible.filter((candidate) => candidate.kind === 'agent')
  const openCodeAgents = visible.filter((candidate) => candidate.kind === 'opencode')

  return (
    <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
      <span className="text-xs font-medium text-muted-foreground">{label('chat.appAgents')}</span>
      {appAgents.map((candidate) => (
        <CandidateRow
          key={candidate.key}
          candidate={candidate}
          selected={selected.has(candidate.key)}
          paid={paid.has(candidate.key)}
          host={candidate.key === hostKey}
          showPaid={showPaid}
          readOnly={readOnly}
          onToggle={() => onToggle(candidate.key)}
          onTogglePaid={() => onTogglePaid(candidate.key)}
          onSetHost={onSetHost ? () => onSetHost(candidate.key) : undefined}
        />
      ))}
      {openCodeAgents.length > 0 ? (
        <span className="mt-2 text-xs font-medium text-muted-foreground">
          {label('chat.openCodeAgents')}
        </span>
      ) : null}
      {openCodeAgents.map((candidate) => (
        <CandidateRow
          key={candidate.key}
          candidate={candidate}
          selected={selected.has(candidate.key)}
          paid={false}
          host={false}
          showPaid={showPaid}
          readOnly={readOnly}
          onToggle={() => onToggle(candidate.key)}
          onTogglePaid={() => undefined}
        />
      ))}
    </div>
  )
}

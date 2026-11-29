import { label } from '../../../../shared/labels'
import { ToggleSwitch } from '@/components/common'
import { Button } from '@/components/ui/button'
import { AgentAvatar } from '@/components/shell/agent-avatar'

/** One conversation candidate: an app agent or an OpenCode agent. */
export interface ChatCandidate {
  key: string
  kind: 'agent' | 'opencode'
  id: string
  name: string
  color: string
  src?: string
  background?: string | null
  badge?: string
}

function CandidateRow({
  candidate,
  selected,
  paid,
  host,
  onToggle,
  onTogglePaid,
  onSetHost
}: {
  candidate: ChatCandidate
  selected: boolean
  paid: boolean
  host: boolean
  onToggle: () => void
  onTogglePaid: () => void
  onSetHost?: () => void
}): React.JSX.Element {
  const canHost = candidate.kind === 'agent' && selected

  return (
    <div className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
      <AgentAvatar
        name={candidate.name}
        color={candidate.color}
        src={candidate.src}
        background={candidate.background}
        badge={candidate.badge}
      />
      <span className="min-w-0 flex-1 truncate text-sm">{candidate.name}</span>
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
      {candidate.kind === 'agent' && selected ? (
        <ToggleSwitch
          checked={paid}
          labelText={label('chat.participantPaid', { name: candidate.name })}
          onChange={onTogglePaid}
        />
      ) : null}
      <ToggleSwitch
        checked={selected}
        labelText={label('chat.participantToggle', { name: candidate.name })}
        onChange={onToggle}
      />
    </div>
  )
}

/** Conversation roster: app agents and OpenCode agents, one paid slot per agent. */
export function ChatParticipantPicker({
  candidates,
  selected,
  paid,
  hostKey,
  onToggle,
  onTogglePaid,
  onSetHost
}: {
  candidates: ChatCandidate[]
  selected: Set<string>
  paid: Set<string>
  hostKey?: string | null
  onToggle: (key: string) => void
  onTogglePaid: (key: string) => void
  onSetHost?: (key: string) => void
}): React.JSX.Element {
  const appAgents = candidates.filter((candidate) => candidate.kind === 'agent')
  const openCodeAgents = candidates.filter((candidate) => candidate.kind === 'opencode')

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
          onToggle={() => onToggle(candidate.key)}
          onTogglePaid={() => undefined}
        />
      ))}
    </div>
  )
}

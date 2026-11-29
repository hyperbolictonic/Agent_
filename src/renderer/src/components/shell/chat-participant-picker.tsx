import { label } from '../../../../shared/labels'
import { ToggleSwitch } from '@/components/common'
import { AgentAvatar } from '@/components/shell/agent-avatar'

/** One invite candidate: an app agent or an OpenCode agent. */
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
  onToggle
}: {
  candidate: ChatCandidate
  selected: boolean
  onToggle: () => void
}): React.JSX.Element {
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
      <ToggleSwitch
        checked={selected}
        labelText={label('chat.participantToggle', { name: candidate.name })}
        onChange={onToggle}
      />
    </div>
  )
}

/** Two invite lists: the app's agents and the OpenCode agents. */
export function ChatParticipantPicker({
  candidates,
  selected,
  onToggle
}: {
  candidates: ChatCandidate[]
  selected: Set<string>
  onToggle: (key: string) => void
}): React.JSX.Element {
  const appAgents = candidates.filter((candidate) => candidate.kind === 'agent')
  const openCodeAgents = candidates.filter((candidate) => candidate.kind === 'opencode')

  return (
    <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
      <span className="text-xs font-medium text-muted-foreground">{label('chat.appAgents')}</span>
      {appAgents.map((candidate) => (
        <CandidateRow
          key={candidate.key}
          candidate={candidate}
          selected={selected.has(candidate.key)}
          onToggle={() => onToggle(candidate.key)}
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
          onToggle={() => onToggle(candidate.key)}
        />
      ))}
    </div>
  )
}

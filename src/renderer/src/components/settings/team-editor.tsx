import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Team, TeamMember } from '../../../../shared/team-types'
import { HintText, LabeledField, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ChatParticipantPicker } from '@/components/shell/chat-participant-picker'
import { chatCandidates, type ChatCandidate } from '@/components/shell/chat-candidates'
import { useAppStore } from '@/stores/app-store'

/** The editable fields of a team. */
export interface TeamPatch {
  name: string
  brief: string
  members: TeamMember[]
}

const NO_PAID = new Set<string>()

function memberKeys(members: TeamMember[]): string {
  return members
    .map((member) => `${member.kind}:${member.id}`)
    .sort()
    .join('|')
}

function TeamRoster({
  candidates,
  selected,
  onToggle
}: {
  candidates: ChatCandidate[]
  selected: Set<string>
  onToggle: (key: string) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('teams.members')}>
      <ChatParticipantPicker
        candidates={candidates}
        selected={selected}
        paid={NO_PAID}
        showPaid={false}
        onToggle={onToggle}
        onTogglePaid={() => undefined}
      />
      <HintText className="p-0">{label('teams.membersHint')}</HintText>
    </LabeledField>
  )
}

/** Edit a team's name, brief, and roster. */
export function TeamEditor({
  team,
  onSave,
  onDelete,
  onDirtyChange
}: {
  team: Team
  onSave: (patch: TeamPatch) => void
  onDelete: () => void
  onDirtyChange: (dirty: boolean) => void
}): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const candidates = chatCandidates(bots, agents, showOpenCodeAgents)
  const [name, setName] = useState(team.name)
  const [brief, setBrief] = useState(team.brief)
  const [selected, setSelected] = useState(
    () => new Set(team.members.map((member) => `${member.kind}:${member.id}`))
  )

  const members = candidates
    .filter((candidate) => selected.has(candidate.key))
    .map((candidate) => ({ kind: candidate.kind, id: candidate.id, name: candidate.name }))
  const dirty =
    name.trim() !== team.name ||
    brief.trim() !== team.brief ||
    memberKeys(members) !== memberKeys(team.members)

  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  const toggle = (key: string): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        onSave({ name: name.trim(), brief: brief.trim(), members })
      }}
    >
      <Stack>
        <LabeledField as="label" label={label('teams.name')}>
          <Input
            aria-label={label('teams.name')}
            value={name}
            placeholder={label('teams.namePlaceholder')}
            onChange={(event) => setName(event.target.value)}
          />
        </LabeledField>
        <LabeledField as="label" label={label('teams.brief')}>
          <Textarea
            aria-label={label('teams.brief')}
            value={brief}
            rows={4}
            placeholder={label('teams.briefPlaceholder')}
            onChange={(event) => setBrief(event.target.value)}
          />
        </LabeledField>
        <HintText className="p-0">{label('teams.briefHint')}</HintText>
      </Stack>

      <TeamRoster candidates={candidates} selected={selected} onToggle={toggle} />

      <div className="flex items-center justify-between gap-2">
        <Button variant="destructive" type="button" size="sm" onClick={onDelete}>
          {label('teams.delete')}
        </Button>
        <Button type="submit" disabled={!name.trim() || !dirty}>
          {label('teams.save')}
        </Button>
      </div>
    </form>
  )
}

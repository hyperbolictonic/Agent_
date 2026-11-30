import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { CreateChatParticipant } from '../../../../shared/chat-contracts'
import type { Project } from '../../../../shared/project-types'
import { HintText, LabeledField, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ChatParticipantPicker } from '@/components/shell/chat-participant-picker'
import { chatCandidates, type ChatCandidate } from '@/components/shell/chat-candidates'
import { useAppStore } from '@/stores/app-store'

/** The editable fields of a project. */
export interface ProjectPatch {
  name: string
  brief: string
  participants: CreateChatParticipant[]
}

function memberKeys(participants: { kind: string; id: string }[]): string {
  return participants
    .map((member) => `${member.kind}:${member.id}`)
    .sort()
    .join('|')
}

function paidKeys(participants: Project['participants']): string {
  return participants
    .filter((member) => member.spendMode === 'paid')
    .map((member) => `${member.kind}:${member.id}`)
    .sort()
    .join('|')
}

function ProjectRoster({
  candidates,
  selected,
  paid,
  onToggle,
  onTogglePaid
}: {
  candidates: ChatCandidate[]
  selected: Set<string>
  paid: Set<string>
  onToggle: (key: string) => void
  onTogglePaid: (key: string) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('projects.members')}>
      <ChatParticipantPicker
        candidates={candidates}
        selected={selected}
        paid={paid}
        hostKey={null}
        onToggle={onToggle}
        onTogglePaid={onTogglePaid}
      />
      <HintText className="p-0">{label('projects.membersHint')}</HintText>
    </LabeledField>
  )
}

/** Own the editable project fields and the dirty check. */
function useProjectDraft(
  project: Project,
  onDirtyChange: (dirty: boolean) => void
): {
  name: string
  setName: (value: string) => void
  brief: string
  setBrief: (value: string) => void
  candidates: ChatCandidate[]
  selected: Set<string>
  paid: Set<string>
  participants: CreateChatParticipant[]
  dirty: boolean
  toggle: (key: string) => void
  togglePaid: (key: string) => void
} {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const candidates = chatCandidates(bots, agents, showOpenCodeAgents)
  const [name, setName] = useState(project.name)
  const [brief, setBrief] = useState(project.brief)
  const [selected, setSelected] = useState(
    () => new Set(project.participants.map((member) => `${member.kind}:${member.id}`))
  )
  const [paid, setPaid] = useState(
    () =>
      new Set(
        project.participants
          .filter((member) => member.spendMode === 'paid')
          .map((member) => `${member.kind}:${member.id}`)
      )
  )

  const participants: CreateChatParticipant[] = candidates
    .filter((candidate) => selected.has(candidate.key))
    .map((candidate) => ({
      kind: candidate.kind,
      id: candidate.id,
      name: candidate.name,
      spendMode: candidate.kind === 'agent' && paid.has(candidate.key) ? 'paid' : undefined
    }))
  const dirty =
    name.trim() !== project.name ||
    brief.trim() !== project.brief ||
    memberKeys(participants) !== memberKeys(project.participants) ||
    [...paid].sort().join('|') !== paidKeys(project.participants)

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

  const togglePaid = (key: string): void => {
    setPaid((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return {
    name,
    setName,
    brief,
    setBrief,
    candidates,
    selected,
    paid,
    participants,
    dirty,
    toggle,
    togglePaid
  }
}

/** Edit a project's name, brief, and shared roster. */
export function ProjectEditor({
  project,
  onSave,
  onDelete,
  onDirtyChange
}: {
  project: Project
  onSave: (patch: ProjectPatch) => void
  onDelete: () => void
  onDirtyChange: (dirty: boolean) => void
}): React.JSX.Element {
  const draft = useProjectDraft(project, onDirtyChange)

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!draft.name.trim()) return
        onSave({
          name: draft.name.trim(),
          brief: draft.brief.trim(),
          participants: draft.participants
        })
      }}
    >
      <Stack>
        <LabeledField as="label" label={label('projects.name')}>
          <Input
            aria-label={label('projects.name')}
            value={draft.name}
            placeholder={label('projects.namePlaceholder')}
            onChange={(event) => draft.setName(event.target.value)}
          />
        </LabeledField>
        <LabeledField label={label('projects.folder')}>
          <span className="break-all text-sm">{project.folder}</span>
          <HintText className="p-0">{label('projects.folderLocked')}</HintText>
        </LabeledField>
        <LabeledField as="label" label={label('projects.brief')}>
          <Textarea
            aria-label={label('projects.brief')}
            value={draft.brief}
            rows={4}
            placeholder={label('projects.briefPlaceholder')}
            onChange={(event) => draft.setBrief(event.target.value)}
          />
        </LabeledField>
        <HintText className="p-0">{label('projects.briefHint')}</HintText>
      </Stack>

      <ProjectRoster
        candidates={draft.candidates}
        selected={draft.selected}
        paid={draft.paid}
        onToggle={draft.toggle}
        onTogglePaid={draft.togglePaid}
      />

      <div className="flex items-center justify-between gap-2">
        <Button variant="destructive" type="button" size="sm" onClick={onDelete}>
          {label('projects.delete')}
        </Button>
        <Button type="submit" disabled={!draft.name.trim() || !draft.dirty}>
          {label('projects.save')}
        </Button>
      </div>
    </form>
  )
}

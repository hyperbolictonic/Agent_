import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project, ProjectTeamRef } from '../../../../shared/project-types'
import type { Team } from '../../../../shared/team-types'
import { HintText, LabeledField, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { NewSessionTeam } from '@/components/shell/new-session-team'
import { RosterMultiSelect } from '@/components/shell/roster-multi-select'
import { useProjectAgents, type AgentDraft } from './use-project-agents'
import { useTeamStore } from '@/stores/team-store'

/** The editable fields of a project. */
export interface ProjectPatch {
  name: string
  brief: string
  teams: ProjectTeamRef[]
  agents: string[]
}

function teamIDs(project: Project): string[] {
  return (project.teams ?? []).map((team) => team.id)
}

/** Agents attached to the project itself, drawn from the app bot list. */
function useProjectDraft(
  project: Project,
  onDirtyChange: (dirty: boolean) => void
): {
  name: string
  setName: (value: string) => void
  brief: string
  setBrief: (value: string) => void
  allTeams: Team[]
  applied: Team[]
  teams: ProjectTeamRef[]
  agents: AgentDraft
  dirty: boolean
  add: (id: string) => void
  remove: (id: string) => void
  clear: () => void
} {
  const allTeams = useTeamStore((state) => state.teams)
  const [name, setName] = useState(project.name)
  const [brief, setBrief] = useState(project.brief)
  const [selected, setSelected] = useState<string[]>(() => teamIDs(project))
  const agents = useProjectAgents(project.agents ?? [])

  const applied = selected
    .map((id) => allTeams.find((team) => team.id === id))
    .filter((team): team is Team => Boolean(team))
  const teams = applied.map((team) => ({ id: team.id, name: team.name }))
  const dirty =
    name.trim() !== project.name ||
    brief.trim() !== project.brief ||
    selected.join('|') !== teamIDs(project).join('|') ||
    agents.ids.join('|') !== (project.agents ?? []).join('|')

  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  return {
    name,
    setName,
    brief,
    setBrief,
    allTeams,
    applied,
    teams,
    agents,
    dirty,
    add: (id) => setSelected((current) => (current.includes(id) ? current : [...current, id])),
    remove: (id) => setSelected((current) => current.filter((item) => item !== id)),
    clear: () => setSelected([])
  }
}

/** Everything the editor's fields render from. */
type ProjectDraft = ReturnType<typeof useProjectDraft>

/** The teams and agents pickers, side by side, with their hints. */
function ProjectRosterFields({ draft }: { draft: ProjectDraft }): React.JSX.Element {
  const teamBrief = draft.applied
    .map((team) => team.brief)
    .filter(Boolean)
    .join('\n\n')

  return (
    <>
      <div className="grid gap-4 @lg:grid-cols-2">
        <Stack gap={2}>
          <NewSessionTeam
            teams={draft.allTeams}
            applied={draft.applied}
            brief={teamBrief}
            missingMembers={0}
            onAdd={draft.add}
            onRemove={draft.remove}
            onClear={draft.clear}
          />
          <HintText className="p-0">{label('projects.teamsHint')}</HintText>
        </Stack>
        <RosterMultiSelect
          label={label('projects.agents')}
          addLabel={label('projects.agentsAdd')}
          clearLabel={label('projects.agentsClear')}
          emptyHint={label('projects.agentsNone')}
          options={draft.agents.bots}
          applied={draft.agents.applied}
          onAdd={draft.agents.add}
          onRemove={draft.agents.remove}
          onClear={draft.agents.clear}
        />
      </div>
      <HintText className="p-0">{label('projects.agentsHint')}</HintText>
    </>
  )
}

/** Edit a project's name, brief, attached teams, and agents. */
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
          teams: draft.teams,
          agents: draft.agents.ids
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

      <ProjectRosterFields draft={draft} />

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

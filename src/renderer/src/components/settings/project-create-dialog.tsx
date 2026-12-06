import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project, ProjectTeamRef } from '../../../../shared/project-types'
import type { Team } from '../../../../shared/team-types'
import { CreateDialog, Grow, HintText, Row, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NewSessionTeam } from '@/components/shell/new-session-team'
import { useAppStore } from '@/stores/app-store'
import { useProjectStore } from '@/stores/project-store'
import { useTeamStore } from '@/stores/team-store'

interface ProjectDraft {
  name: string
  setName: (value: string) => void
  mode: 'new' | 'existing'
  setMode: (mode: 'new' | 'existing') => void
  folder: string
  effectiveParent: string
  applied: Team[]
  teams: Team[]
  addTeam: (id: string) => void
  removeTeam: (id: string) => void
  clearTeams: () => void
  choosing: boolean
  choose: (kind: 'folder' | 'parent') => Promise<void>
  create: () => Promise<Project | undefined>
  reset: () => void
}

/** State and file pickers for one new project. */
function useProjectDraft(): ProjectDraft {
  const createProject = useProjectStore((state) => state.create)
  const workspaceInfo = useAppStore((state) => state.workspaceInfo)
  const teams = useTeamStore((state) => state.teams)
  const [name, setName] = useState('')
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [folder, setFolder] = useState('')
  const [parent, setParent] = useState('')
  const [teamIDs, setTeamIDs] = useState<string[]>([])
  const [choosing, setChoosing] = useState(false)

  const applied = teamIDs
    .map((id) => teams.find((team) => team.id === id))
    .filter((team): team is Team => Boolean(team))

  const reset = (): void => {
    setName('')
    setMode('new')
    setFolder('')
    setParent('')
    setTeamIDs([])
  }

  const choose = async (kind: 'folder' | 'parent'): Promise<void> => {
    setChoosing(true)
    try {
      const chosen = await window.api.chooseWorkspaceFolder()
      if (!chosen) return
      if (kind === 'folder') setFolder(chosen)
      else setParent(chosen)
    } finally {
      setChoosing(false)
    }
  }

  const create = async (): Promise<Project | undefined> => {
    const value = name.trim()
    const effectiveParent = parent || workspaceInfo?.projects || ''
    if (!value) return
    if (mode === 'existing' && !folder) return
    if (mode === 'new' && !effectiveParent) return
    const refs: ProjectTeamRef[] = applied.map((team) => ({ id: team.id, name: team.name }))
    const project = await createProject({
      name: value,
      ...(mode === 'existing' ? { folder } : { newFolder: true, parent: effectiveParent }),
      teams: refs.length ? refs : undefined
    })
    if (project) reset()
    return project
  }

  return {
    name,
    setName,
    mode,
    setMode,
    folder,
    effectiveParent: parent || workspaceInfo?.projects || '',
    applied,
    teams,
    addTeam: (id) => setTeamIDs((current) => (current.includes(id) ? current : [...current, id])),
    removeTeam: (id) => setTeamIDs((current) => current.filter((item) => item !== id)),
    clearTeams: () => setTeamIDs([]),
    choosing,
    choose,
    create,
    reset
  }
}

function FolderRow({
  value,
  action,
  disabled,
  onChoose
}: {
  value: string
  action: string
  disabled: boolean
  onChoose: () => void
}): React.JSX.Element {
  return (
    <Row>
      <Grow className="truncate text-xs text-muted-foreground">{value}</Grow>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onChoose}>
        {action}
      </Button>
    </Row>
  )
}

function ProjectFields({ draft }: { draft: ProjectDraft }): React.JSX.Element {
  return (
    <Stack>
      <Input
        aria-label={label('projects.name')}
        placeholder={label('projects.namePlaceholder')}
        value={draft.name}
        onChange={(event) => draft.setName(event.target.value)}
      />

      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant={draft.mode === 'new' ? 'default' : 'outline'}
          onClick={() => draft.setMode('new')}
        >
          {label('projects.mode.new')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={draft.mode === 'existing' ? 'default' : 'outline'}
          onClick={() => draft.setMode('existing')}
        >
          {label('projects.mode.existing')}
        </Button>
      </div>

      <FolderRow
        value={
          draft.mode === 'new'
            ? draft.effectiveParent || '…'
            : draft.folder || label('projects.folderHint')
        }
        action={
          draft.mode === 'new' ? label('projects.chooseParent') : label('projects.chooseFolder')
        }
        disabled={draft.choosing}
        onChoose={() => void draft.choose(draft.mode === 'new' ? 'parent' : 'folder')}
      />
      <HintText className="p-0">
        {draft.mode === 'new'
          ? label('projects.newFolderHint', { path: draft.effectiveParent || '…' })
          : label('projects.folderHint')}
      </HintText>

      <NewSessionTeam
        teams={draft.teams}
        applied={draft.applied}
        brief={draft.applied
          .map((team) => team.brief)
          .filter(Boolean)
          .join('\n\n')}
        missingMembers={0}
        onAdd={draft.addTeam}
        onRemove={draft.removeTeam}
        onClear={draft.clearTeams}
      />
      <HintText className="p-0">{label('projects.create.teamsHint')}</HintText>
    </Stack>
  )
}

/**
 * Name a new project and choose an existing or new folder.
 * @chrome form - Name a new project and choose its folder and teams.
 * @surface project.create - Choose a folder and name for a new project.
 */
export function ProjectCreateDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (project: Project) => void
}): React.JSX.Element {
  const draft = useProjectDraft()
  const error = useProjectStore((state) => state.error)
  const clearError = useProjectStore((state) => state.clearError)

  const change = (next: boolean): void => {
    if (!next) draft.reset()
    clearError()
    onOpenChange(next)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('projects.create.title')}
      description={label('projects.create.description')}
      submitDisabled={
        !draft.name.trim() || (draft.mode === 'existing' ? !draft.folder : !draft.effectiveParent)
      }
      onSubmit={async () => {
        const project = await draft.create()
        if (!project) return
        change(false)
        onCreated(project)
      }}
    >
      <ProjectFields draft={draft} />
      {error ? <HintText tone="danger">{error}</HintText> : null}
    </CreateDialog>
  )
}

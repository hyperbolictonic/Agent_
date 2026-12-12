import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project, ProjectTeamRef } from '../../../../shared/project-types'
import type { Team } from '../../../../shared/team-types'
import type { Bot } from '../../../../shared/types'
import { CreateDialog, Grow, HintText, Row, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NewSessionTeam } from '@/components/shell/new-session-team'
import { RosterMultiSelect } from '@/components/shell/roster-multi-select'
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
  bots: Bot[]
  agents: Bot[]
  addAgent: (id: string) => void
  removeAgent: (id: string) => void
  clearAgents: () => void
  choosing: boolean
  choose: (kind: 'folder' | 'parent') => Promise<void>
  create: () => Promise<Project | undefined>
  reset: () => void
}

/** The agents attached to a new project, drawn from the app's bot list. */
function useProjectAgents(bots: Bot[]): {
  bots: Bot[]
  agents: Bot[]
  ids: string[]
  add: (id: string) => void
  remove: (id: string) => void
  clear: () => void
} {
  const [ids, setIDs] = useState<string[]>([])
  const agents = ids
    .map((id) => bots.find((bot) => bot.id === id))
    .filter((bot): bot is Bot => Boolean(bot))

  return {
    bots,
    agents,
    ids,
    add: (id) => setIDs((current) => (current.includes(id) ? current : [...current, id])),
    remove: (id) => setIDs((current) => current.filter((item) => item !== id)),
    clear: () => setIDs([])
  }
}

/** Where the project folder comes from: an existing one or a new child folder. */
function useFolderChoice(): {
  mode: 'new' | 'existing'
  setMode: (mode: 'new' | 'existing') => void
  folder: string
  effectiveParent: string
  choosing: boolean
  choose: (kind: 'folder' | 'parent') => Promise<void>
  reset: () => void
} {
  const workspaceInfo = useAppStore((state) => state.workspaceInfo)
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [folder, setFolder] = useState('')
  const [parent, setParent] = useState('')
  const [choosing, setChoosing] = useState(false)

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

  return {
    mode,
    setMode,
    folder,
    effectiveParent: parent || workspaceInfo?.projects || '',
    choosing,
    choose,
    reset: () => {
      setMode('new')
      setFolder('')
      setParent('')
    }
  }
}

/** State and file pickers for one new project. */
function useProjectDraft(): ProjectDraft {
  const createProject = useProjectStore((state) => state.create)
  const teams = useTeamStore((state) => state.teams)
  const bots = useAppStore((state) => state.bots)
  const agentDraft = useProjectAgents(bots)
  const place = useFolderChoice()
  const [name, setName] = useState('')
  const [teamIDs, setTeamIDs] = useState<string[]>([])

  const applied = teamIDs
    .map((id) => teams.find((team) => team.id === id))
    .filter((team): team is Team => Boolean(team))

  const reset = (): void => {
    setName('')
    setTeamIDs([])
    agentDraft.clear()
    place.reset()
  }

  const create = async (): Promise<Project | undefined> => {
    const value = name.trim()
    if (!value) return
    if (place.mode === 'existing' && !place.folder) return
    if (place.mode === 'new' && !place.effectiveParent) return
    const refs: ProjectTeamRef[] = applied.map((team) => ({ id: team.id, name: team.name }))
    const project = await createProject({
      name: value,
      ...(place.mode === 'existing'
        ? { folder: place.folder }
        : { newFolder: true, parent: place.effectiveParent }),
      teams: refs.length ? refs : undefined,
      agents: agentDraft.ids.length ? agentDraft.ids : undefined
    })
    if (project) reset()
    return project
  }

  return {
    name,
    setName,
    mode: place.mode,
    setMode: place.setMode,
    folder: place.folder,
    effectiveParent: place.effectiveParent,
    applied,
    teams,
    addTeam: (id) => setTeamIDs((current) => (current.includes(id) ? current : [...current, id])),
    removeTeam: (id) => setTeamIDs((current) => current.filter((item) => item !== id)),
    clearTeams: () => setTeamIDs([]),
    bots: agentDraft.bots,
    agents: agentDraft.agents,
    addAgent: agentDraft.add,
    removeAgent: agentDraft.remove,
    clearAgents: agentDraft.clear,
    choosing: place.choosing,
    choose: place.choose,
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

      <RosterMultiSelect
        label={label('projects.create.agents')}
        addLabel={label('projects.create.agentsAdd')}
        clearLabel={label('projects.create.agentsClear')}
        emptyHint={label('projects.create.agentsNone')}
        options={draft.bots}
        applied={draft.agents}
        onAdd={draft.addAgent}
        onRemove={draft.removeAgent}
        onClear={draft.clearAgents}
      />
      <HintText className="p-0">{label('projects.create.agentsHint')}</HintText>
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

import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { ProjectCreateDialog } from '@/components/settings/project-create-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useAppStore } from '@/stores/app-store'
import { ChatParticipantPicker } from './chat-participant-picker'
import { NewSessionTeam } from './new-session-team'
import { SelectField } from './select-field'
import { useNewConversation } from './use-new-conversation'

function WorkspaceLocation({
  parent,
  defaultPath,
  onChoose,
  onClear
}: {
  parent: string | null
  defaultPath?: string
  onChoose: () => void
  onClear: () => void
}): React.JSX.Element {
  const current = parent ?? `${label('settings.general.workspaceDefault')}: ${defaultPath ?? '…'}`
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="text-sm font-medium">{label('sessions.new.workspace')}</div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {label('sessions.new.workspaceDetail')}
      </p>
      <div className="mt-2 flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={current}>
          {current}
        </span>
        {parent ? (
          <Button variant="ghost" size="sm" type="button" onClick={onClear}>
            {label('sessions.new.useDefault')}
          </Button>
        ) : null}
        <Button variant="outline" size="sm" type="button" onClick={onChoose}>
          {label('sessions.new.chooseFolder')}
        </Button>
      </div>
    </div>
  )
}

const CREATE_PROJECT = '__create_project__'

/** Project selector shown above the roster. */
function ProjectPicker({
  projects,
  projectID,
  project,
  onChange,
  onCreate
}: {
  projects: { id: string; name: string }[]
  projectID: string | null
  project: boolean
  onChange: (id: string | null) => void
  onCreate: () => void
}): React.JSX.Element {
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{label('sessions.new.project')}</span>
        <SelectField
          label={label('sessions.new.project')}
          value={projectID ?? 'none'}
          options={[
            { value: 'none', label: label('sessions.new.noProject') },
            ...projects.map((item) => ({ value: item.id, label: item.name })),
            { value: CREATE_PROJECT, label: label('sessions.new.projectCreate') }
          ]}
          onChange={(value) => {
            if (value === CREATE_PROJECT) {
              onCreate()
              return
            }
            onChange(value === 'none' ? null : value)
          }}
        />
      </div>
      {project ? <HintText className="p-0">{label('sessions.new.projectHint')}</HintText> : null}
    </>
  )
}

function SessionHints({
  hostKey,
  project,
  bots
}: {
  hostKey: string | null
  project: boolean
  bots: number
}): React.JSX.Element {
  if (hostKey) return <HintText className="p-0">{label('sessions.new.hostHint')}</HintText>
  return (
    <HintText className="p-0" tone="danger">
      {project
        ? label('sessions.new.projectNoHost')
        : bots === 0
          ? label('sessions.new.noAgents')
          : label('sessions.new.pickHost')}
    </HintText>
  )
}

function ProjectTeamPicker({
  teams,
  teamID,
  onChange
}: {
  teams: { id: string; name: string }[]
  teamID: string | null
  onChange: (id: string | null) => void
}): React.JSX.Element {
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{label('sessions.new.projectTeam')}</span>
        <SelectField
          label={label('sessions.new.projectTeam')}
          value={teamID ?? 'none'}
          options={[
            { value: 'none', label: label('sessions.new.projectTeam') },
            ...teams.map((team) => ({ value: team.id, label: team.name }))
          ]}
          onChange={(value) => onChange(value === 'none' ? null : value)}
        />
      </div>
      <HintText className="p-0">{label('sessions.new.projectTeamHint')}</HintText>
    </>
  )
}

function SessionBody({
  conversation,
  defaultChats,
  botCount
}: {
  conversation: ReturnType<typeof useNewConversation>
  defaultChats?: string
  botCount: number
}): React.JSX.Element {
  return (
    <>
      <ChatParticipantPicker
        candidates={conversation.candidates}
        selected={conversation.selected}
        paid={conversation.paid}
        hostKey={conversation.hostKey}
        readOnly={Boolean(conversation.project)}
        onToggle={conversation.toggle}
        onTogglePaid={conversation.togglePaid}
        onSetHost={conversation.setHost}
      />

      {conversation.isChat && !conversation.project ? (
        <WorkspaceLocation
          parent={conversation.workspaceParent}
          defaultPath={defaultChats}
          onChoose={() => void conversation.chooseWorkspaceParent()}
          onClear={conversation.clearWorkspaceParent}
        />
      ) : null}

      <SessionHints
        hostKey={conversation.hostKey}
        project={Boolean(conversation.project)}
        bots={botCount}
      />
    </>
  )
}

function StartFooter({
  canStart,
  onCancel
}: {
  canStart: boolean
  onCancel: () => void
}): React.JSX.Element {
  return (
    <DialogFooter>
      <Button variant="outline" type="button" onClick={onCancel}>
        {label('common.cancel')}
      </Button>
      <Button type="submit" disabled={!canStart}>
        {label('sessions.new.start')}
      </Button>
    </DialogFooter>
  )
}

function NewSessionForm({
  conversation,
  defaultChats,
  botCount,
  onCancel,
  onCreateProject
}: {
  conversation: ReturnType<typeof useNewConversation>
  defaultChats?: string
  botCount: number
  onCancel: () => void
  onCreateProject: () => void
}): React.JSX.Element {
  return (
    <DialogContent className="sm:max-w-lg">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void conversation.submit()
        }}
      >
        <DialogHeader>
          <DialogTitle>{label('sessions.new')}</DialogTitle>
          <DialogDescription>{label('sessions.new.description')}</DialogDescription>
        </DialogHeader>

        <ProjectPicker
          projects={conversation.projects}
          projectID={conversation.projectID}
          project={Boolean(conversation.project)}
          onChange={conversation.setProject}
          onCreate={onCreateProject}
        />

        {conversation.projectTeams.length > 0 ? (
          <ProjectTeamPicker
            teams={conversation.projectTeams}
            teamID={conversation.teamID}
            onChange={conversation.setTeam}
          />
        ) : null}

        {conversation.project ? null : (
          <NewSessionTeam
            teams={conversation.teams}
            applied={conversation.applied}
            brief={conversation.brief}
            missingMembers={conversation.missingMembers}
            onAdd={conversation.applyTeam}
            onRemove={conversation.removeTeam}
            onClear={conversation.clearTeams}
          />
        )}

        <SessionBody conversation={conversation} defaultChats={defaultChats} botCount={botCount} />

        <StartFooter canStart={conversation.canStart} onCancel={onCancel} />
      </form>
    </DialogContent>
  )
}

/**
 * Choose one or many agents for a new conversation.
 * @chrome custom - Host, teams, project and workspace are chosen in one composing pass.
 * @surface conversation.start - Choose one or many agents; one of yours hosts, extras make it a chat.
 */
export function NewSessionDialog(): React.JSX.Element {
  const open = useAppStore((state) => state.newSessionOpen)
  const setOpen = useAppStore((state) => state.setNewSessionOpen)
  const bots = useAppStore((state) => state.bots)
  const workspaceInfo = useAppStore((state) => state.workspaceInfo)
  const conversation = useNewConversation()
  const [creatingProject, setCreatingProject] = useState(false)

  const close = (next: boolean): void => {
    if (!next) {
      conversation.reset()
      setCreatingProject(false)
    }
    setOpen(next)
  }

  return (
    <>
      <Dialog open={open && !creatingProject} onOpenChange={close}>
        <NewSessionForm
          conversation={conversation}
          defaultChats={workspaceInfo?.chats}
          botCount={bots.length}
          onCancel={() => close(false)}
          onCreateProject={() => setCreatingProject(true)}
        />
      </Dialog>

      <ProjectCreateDialog
        open={open && creatingProject}
        onOpenChange={(next) => {
          if (!next) setCreatingProject(false)
        }}
        onCreated={(project) => {
          conversation.setProject(project.id)
          setCreatingProject(false)
        }}
      />
    </>
  )
}

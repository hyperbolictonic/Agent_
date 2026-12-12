import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { CreateDialog, HintText, Stack } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { SelectField } from './select-field'

function MoveTargets({
  projects,
  projectTeams,
  projectID,
  teamID,
  onProject,
  onTeam
}: {
  projects: { id: string; name: string }[]
  projectTeams: { id: string; name: string }[]
  projectID: string
  teamID: string
  onProject: (value: string) => void
  onTeam: (value: string) => void
}): React.JSX.Element {
  if (projects.length === 0) return <HintText>{label('sessions.move.noProjects')}</HintText>
  return (
    <>
      <SelectField
        label={label('sessions.move.project')}
        value={projectID}
        maxWidth="max-w-full"
        options={[
          { value: 'none', label: label('sessions.move.project') },
          ...projects.map((item) => ({ value: item.id, label: item.name }))
        ]}
        onChange={onProject}
      />
      {projectTeams.length > 0 ? (
        <SelectField
          label={label('sessions.move.team')}
          value={teamID}
          maxWidth="max-w-full"
          options={[
            { value: 'none', label: label('sessions.move.team') },
            ...projectTeams.map((team) => ({ value: team.id, label: team.name }))
          ]}
          onChange={onTeam}
        />
      ) : null}
    </>
  )
}

/** Step two: the session keeps its own agent unless one is added now. */
function AgentStep({
  agentName,
  bots,
  agentID,
  onAgent
}: {
  agentName?: string
  bots: Bot[]
  agentID: string
  onAgent: (value: string) => void
}): React.JSX.Element {
  return (
    <>
      <HintText className="p-0">
        {label('sessions.move.keepsAgent', {
          agent: agentName ?? label('sessions.move.currentAgent')
        })}
      </HintText>
      <SelectField
        label={label('sessions.move.addAgent')}
        value={agentID}
        maxWidth="max-w-full"
        options={[
          { value: 'none', label: label('sessions.move.addAgentNone') },
          ...bots.map((bot) => ({ value: bot.id, label: bot.name }))
        ]}
        onChange={onAgent}
      />
      <HintText className="p-0">{label('sessions.move.addAgentHint')}</HintText>
    </>
  )
}

/** Target, optional agent step, and the move itself. */
function useMoveWizard(
  session: SessionSummary,
  onOpenChange: (open: boolean) => void
): {
  projects: { id: string; name: string }[]
  bots: Bot[]
  projectID: string
  teamID: string
  agentID: string
  projectTeams: { id: string; name: string }[]
  needsAgentStep: boolean
  onAgentStep: boolean
  agentName?: string
  busy: boolean
  blocked: boolean
  error: string | null
  chooseProject: (value: string) => void
  setTeamID: (value: string) => void
  setAgentID: (value: string) => void
  back: () => void
  submit: () => void
  reset: () => void
} {
  const projects = useProjectStore((state) => state.projects)
  const updateProject = useProjectStore((state) => state.update)
  const projectError = useProjectStore((state) => state.error)
  const moveToProject = useChatStore((state) => state.moveToProject)
  const chatError = useChatStore((state) => state.error)
  const refreshSessions = useAppStore((state) => state.refreshSessions)
  const bots = useAppStore((state) => state.bots)
  const [projectID, setProjectID] = useState('none')
  const [teamID, setTeamID] = useState('none')
  const [agentID, setAgentID] = useState('none')
  const [step, setStep] = useState<1 | 2>(1)
  const [busy, setBusy] = useState(false)
  const [attachFailed, setAttachFailed] = useState(false)

  const project = projects.find((item) => item.id === projectID)
  const projectTeams = project?.teams ?? []
  const needsAgentStep =
    Boolean(project) && projectTeams.length === 0 && (project?.agents ?? []).length === 0
  const onAgentStep = step === 2 && needsAgentStep
  const agentName = bots.find((bot) => bot.id === session.botID)?.name
  const blocked = projectID === 'none' || busy || (projectTeams.length > 0 && teamID === 'none')

  const reset = (): void => {
    setProjectID('none')
    setTeamID('none')
    setAgentID('none')
    setStep(1)
  }

  const chooseProject = (value: string): void => {
    setProjectID(value)
    setTeamID(projects.find((item) => item.id === value)?.teams?.[0]?.id ?? 'none')
    setAgentID('none')
    setStep(1)
  }

  const move = async (): Promise<void> => {
    if (projectID === 'none' || busy) return
    if (projectTeams.length > 0 && teamID === 'none') return
    setBusy(true)
    setAttachFailed(false)
    try {
      const known = project?.agents ?? []
      if (onAgentStep && agentID !== 'none' && !known.includes(agentID)) {
        // Adding the agent is an extra, never a gate: a refused update keeps the
        // dialog open with its reason and drops the choice, so the next press moves.
        if (!(await updateProject({ projectID, agents: [...known, agentID] }))) {
          setAttachFailed(true)
          setAgentID('none')
          return
        }
      }
      const chat = await moveToProject({
        sessionID: session.id,
        projectID,
        teamID: teamID === 'none' ? undefined : teamID,
        title: session.title
      })
      if (!chat) return
      await refreshSessions()
      onOpenChange(false)
      reset()
    } finally {
      setBusy(false)
    }
  }

  return {
    projects,
    bots,
    projectID,
    teamID,
    agentID,
    projectTeams,
    needsAgentStep,
    onAgentStep,
    agentName,
    busy,
    blocked,
    error: attachFailed ? projectError : chatError,
    chooseProject,
    setTeamID,
    setAgentID,
    back: () => {
      setAgentID('none')
      setStep(1)
    },
    submit: () => {
      if (needsAgentStep && step === 1) setStep(2)
      else void move()
    },
    reset
  }
}

/**
 * Move a session to a project, keeping its transcript.
 * Step two appears only for a project with no agents and no teams, and its default
 * keeps the agent the session already has.
 * @chrome form - Choose the project a session moves into.
 * @surface session.move - Move a session into a project.
 */
export function SessionMoveDialog({
  session,
  open,
  onOpenChange
}: {
  session: SessionSummary
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const wizard = useMoveWizard(session, onOpenChange)
  const submitLabel = wizard.onAgentStep
    ? label('sessions.move.withAgent')
    : wizard.needsAgentStep
      ? label('sessions.move.continue')
      : label('sessions.move.confirm')

  const change = (next: boolean): void => {
    if (!next) wizard.reset()
    onOpenChange(next)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('sessions.move.title')}
      description={label('sessions.move.description')}
      submitLabel={submitLabel}
      submitDisabled={wizard.blocked}
      onBack={wizard.onAgentStep ? wizard.back : undefined}
      onSubmit={wizard.submit}
    >
      <Stack gap={4}>
        {wizard.onAgentStep ? (
          <AgentStep
            agentName={wizard.agentName}
            bots={wizard.bots}
            agentID={wizard.agentID}
            onAgent={wizard.setAgentID}
          />
        ) : (
          <MoveTargets
            projects={wizard.projects}
            projectTeams={wizard.projectTeams}
            projectID={wizard.projectID}
            teamID={wizard.teamID}
            onProject={wizard.chooseProject}
            onTeam={wizard.setTeamID}
          />
        )}

        {wizard.error ? <HintText tone="danger">{wizard.error}</HintText> : null}
      </Stack>
    </CreateDialog>
  )
}

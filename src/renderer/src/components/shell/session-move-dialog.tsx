import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { SessionSummary } from '../../../../shared/types'
import { HintText } from '@/components/common'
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

/**
 * Move a session to a project, keeping its transcript.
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
  const projects = useProjectStore((state) => state.projects)
  const moveToProject = useChatStore((state) => state.moveToProject)
  const error = useChatStore((state) => state.error)
  const refreshSessions = useAppStore((state) => state.refreshSessions)
  const [projectID, setProjectID] = useState('none')
  const [teamID, setTeamID] = useState('none')
  const [busy, setBusy] = useState(false)
  const project = projects.find((item) => item.id === projectID)
  const projectTeams = project?.teams ?? []

  const chooseProject = (value: string): void => {
    setProjectID(value)
    const next = projects.find((item) => item.id === value)
    setTeamID(next?.teams?.[0]?.id ?? 'none')
  }

  const move = async (): Promise<void> => {
    if (projectID === 'none' || busy) return
    if (projectTeams.length > 0 && teamID === 'none') return
    setBusy(true)
    try {
      const chat = await moveToProject({
        sessionID: session.id,
        projectID,
        teamID: teamID === 'none' ? undefined : teamID,
        title: session.title
      })
      if (!chat) return
      await refreshSessions()
      onOpenChange(false)
      setProjectID('none')
      setTeamID('none')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label('sessions.move.title')}</DialogTitle>
          <DialogDescription>{label('sessions.move.description')}</DialogDescription>
        </DialogHeader>

        <MoveTargets
          projects={projects}
          projectTeams={projectTeams}
          projectID={projectID}
          teamID={teamID}
          onProject={chooseProject}
          onTeam={setTeamID}
        />

        {error ? <HintText tone="danger">{error}</HintText> : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {label('common.cancel')}
          </Button>
          <Button
            disabled={
              projectID === 'none' || busy || (projectTeams.length > 0 && teamID === 'none')
            }
            onClick={() => void move()}
          >
            {label('sessions.move.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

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
  const [busy, setBusy] = useState(false)

  const move = async (): Promise<void> => {
    if (projectID === 'none' || busy) return
    setBusy(true)
    try {
      const chat = await moveToProject({
        sessionID: session.id,
        projectID,
        title: session.title
      })
      if (!chat) return
      await refreshSessions()
      onOpenChange(false)
      setProjectID('none')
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

        {projects.length === 0 ? (
          <HintText>{label('sessions.move.noProjects')}</HintText>
        ) : (
          <SelectField
            label={label('sessions.move.project')}
            value={projectID}
            maxWidth="max-w-full"
            options={[
              { value: 'none', label: label('sessions.move.project') },
              ...projects.map((project) => ({ value: project.id, label: project.name }))
            ]}
            onChange={setProjectID}
          />
        )}

        {error ? <HintText tone="danger">{error}</HintText> : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {label('common.cancel')}
          </Button>
          <Button disabled={projectID === 'none' || busy} onClick={() => void move()}>
            {label('sessions.move.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

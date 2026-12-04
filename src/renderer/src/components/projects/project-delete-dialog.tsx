import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import { EnumSelect, HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

/** What to do with a project's sessions and schedules when it is deleted. */
export interface ProjectDeleteChoice {
  deleteSessions: boolean
  deleteSchedules: boolean
}

type Disposition = 'keep' | 'delete'

/** One decision row: what the project owns, and what happens to it. */
function ChoiceRow({
  summary,
  value,
  keepLabel,
  deleteLabel,
  onChange
}: {
  summary: string
  value: Disposition
  keepLabel: string
  deleteLabel: string
  onChange: (value: Disposition) => void
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="font-medium">{summary}</div>
      </div>
      <EnumSelect
        value={value}
        ariaLabel={summary}
        options={[
          { value: 'keep', label: keepLabel },
          { value: 'delete', label: deleteLabel }
        ]}
        onChange={onChange}
      />
    </div>
  )
}

/** The two keep/delete decisions with their counts and loading states. */
function DeleteChoices({
  sessionCount,
  scheduleCount,
  schedulesLoading,
  sessions,
  schedules,
  onSessions,
  onSchedules
}: {
  sessionCount: number
  scheduleCount: number | null
  schedulesLoading: boolean
  sessions: Disposition
  schedules: Disposition
  onSessions: (value: Disposition) => void
  onSchedules: (value: Disposition) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3 text-sm">
      {sessionCount > 0 ? (
        <ChoiceRow
          summary={
            sessionCount === 1
              ? label('projects.delete.sessionOne')
              : label('projects.delete.sessionCount', { count: sessionCount })
          }
          value={sessions}
          keepLabel={label('projects.delete.keepSessions')}
          deleteLabel={label('projects.delete.removeSessions')}
          onChange={onSessions}
        />
      ) : (
        <HintText className="p-0">{label('projects.delete.noSessions')}</HintText>
      )}
      {scheduleCount === null ? (
        <HintText className="p-0" tone={schedulesLoading ? 'muted' : 'danger'}>
          {label(
            schedulesLoading
              ? 'projects.delete.schedulesChecking'
              : 'projects.delete.schedulesUnknown'
          )}
        </HintText>
      ) : scheduleCount > 0 ? (
        <ChoiceRow
          summary={
            scheduleCount === 1
              ? label('projects.delete.scheduleOne')
              : label('projects.delete.scheduleCount', { count: scheduleCount })
          }
          value={schedules}
          keepLabel={label('projects.delete.keepSchedules')}
          deleteLabel={label('projects.delete.removeSchedules')}
          onChange={onSchedules}
        />
      ) : (
        <HintText className="p-0">{label('projects.delete.noSchedules')}</HintText>
      )}
      <HintText className="p-0">{label('projects.delete.folderHint')}</HintText>
    </div>
  )
}

/**
 * Delete a project and choose, in one place, what happens to its sessions and
 * schedules. Keeping either leaves it as a standalone record.
 * @surface project.delete - Delete a project and choose what happens to its sessions and schedules.
 */
export function ProjectDeleteDialog({
  project,
  sessionCount,
  scheduleCount,
  schedulesLoading,
  onOpenChange,
  onConfirm
}: {
  project: Project | null
  sessionCount: number
  /** Null when the schedule list has not loaded or its last fetch failed. */
  scheduleCount: number | null
  schedulesLoading: boolean
  onOpenChange: (open: boolean) => void
  /** Resolve true when the project was removed; false keeps the dialog open. */
  onConfirm: (choice: ProjectDeleteChoice) => Promise<boolean>
}): React.JSX.Element {
  const [sessions, setSessions] = useState<Disposition>('keep')
  const [schedules, setSchedules] = useState<Disposition>('keep')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const close = (open: boolean): void => {
    if (!open && pending) return
    onOpenChange(open)
  }

  const confirm = async (): Promise<void> => {
    if (!project || pending || scheduleCount === null) return
    setPending(true)
    setError(null)
    const removed = await onConfirm({
      deleteSessions: sessions === 'delete',
      deleteSchedules: schedules === 'delete'
    })
    setPending(false)
    if (removed) onOpenChange(false)
    else setError(label('projects.delete.error', { name: project.name }))
  }

  return (
    <Dialog open={Boolean(project)} onOpenChange={close}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{label('projects.delete.title')}</DialogTitle>
          <DialogDescription>
            {project ? label('projects.delete.description', { name: project.name }) : ''}
          </DialogDescription>
        </DialogHeader>

        <DeleteChoices
          sessionCount={sessionCount}
          scheduleCount={scheduleCount}
          schedulesLoading={schedulesLoading}
          sessions={sessions}
          schedules={schedules}
          onSessions={setSessions}
          onSchedules={setSchedules}
        />

        {error ? (
          <div role="alert">
            <HintText tone="danger" className="p-0">
              {error}
            </HintText>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            {label('common.cancel')}
          </Button>
          <Button
            variant="destructive"
            disabled={pending || scheduleCount === null}
            onClick={() => void confirm()}
          >
            {label('projects.delete.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

import { label } from '../../../../shared/labels'
import type { Schedule } from '../../../../shared/schedule-types'
import { HintText, MetaText, Row } from '@/components/common'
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
import { relativeTime, useNow } from './schedule-time'

/**
 * The bounded run log for one schedule: status, summary, and a session link.
 * @surface schedule.log - Read a schedule's finished-run log and open its session.
 */
export function ScheduleLogDialog({
  schedule,
  onClose
}: {
  schedule: Schedule | null
  onClose: () => void
}): React.JSX.Element {
  const selectSession = useAppStore((state) => state.selectSession)
  const setSidebarView = useAppStore((state) => state.setSidebarView)
  const now = useNow()

  const openSession = (sessionID: string | null): void => {
    if (!sessionID) return
    setSidebarView('sessions')
    void selectSession(sessionID)
    onClose()
  }

  const entries = schedule ? [...schedule.notifications].reverse() : []

  return (
    <Dialog open={Boolean(schedule)} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent showCloseButton>
        <DialogHeader>
          <DialogTitle>{label('schedules.log.title')}</DialogTitle>
          <DialogDescription>
            {schedule ? label('schedules.log.description', { name: schedule.name }) : ''}
          </DialogDescription>
        </DialogHeader>

        {entries.length === 0 ? (
          <HintText>{label('schedules.log.empty')}</HintText>
        ) : (
          <div className="flex max-h-96 flex-col gap-2 overflow-y-auto">
            {entries.map((entry) => (
              <div key={entry.id} className="rounded-lg border border-border p-3 text-sm">
                <Row className="justify-between">
                  <span className="font-medium">{label(`schedules.status.${entry.outcome}`)}</span>
                  <MetaText>{relativeTime(entry.runAt, now)}</MetaText>
                </Row>
                <p className="mt-1 break-words text-sm">{entry.summary}</p>
                <div className="mt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!entry.sessionID}
                    onClick={() => openSession(entry.sessionID)}
                  >
                    {entry.sessionID
                      ? label('schedules.log.openSession')
                      : label('schedules.log.otherSession')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {label('common.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

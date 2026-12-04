import { CalendarClockIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { MetaText } from '@/components/common'
import { SidebarMenu, SidebarMenuItem } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { unreadCount, useScheduleStore } from '@/stores/schedule-store'
import { scheduleStatusText, useNow } from '../schedules/schedule-time'

/**
 * The schedules attached to one project, shown beneath its sessions. Rows are
 * read-only summaries; activating one opens the schedule's edit dialog on the
 * Schedules page. Standalone schedules are never listed here.
 */
export function ProjectSchedules({ projectID }: { projectID: string }): React.JSX.Element | null {
  const schedules = useScheduleStore((state) => state.schedules)
  const openEdit = useScheduleStore((state) => state.openEdit)
  const setSidebarView = useAppStore((state) => state.setSidebarView)
  const now = useNow()

  const attached = (schedules ?? []).filter((schedule) => schedule.projectID === projectID)
  if (attached.length === 0) return null

  return (
    <div className="ms-4 border-s border-border/60 ps-1">
      <p className="px-2 pt-1 text-[11px] text-muted-foreground">{label('projects.schedules')}</p>
      <SidebarMenu>
        {attached.map((schedule) => (
          <SidebarMenuItem key={schedule.id}>
            <button
              type="button"
              onClick={() => {
                openEdit(schedule.id)
                setSidebarView('schedules')
              }}
              className="flex h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
            >
              <CalendarClockIcon className="size-3.5 shrink-0 text-muted-foreground/80" />
              <span className="min-w-0 flex-1 truncate">{schedule.name}</span>
              <MetaText className="max-w-full truncate">
                {scheduleStatusText(schedule, now)}
              </MetaText>
              {unreadCount(schedule) > 0 ? (
                <span
                  className="size-1.5 shrink-0 rounded-full bg-primary"
                  aria-label={label('schedules.unread', { count: unreadCount(schedule) })}
                />
              ) : null}
            </button>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </div>
  )
}

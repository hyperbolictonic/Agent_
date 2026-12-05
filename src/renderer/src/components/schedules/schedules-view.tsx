import { PlusIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { SidebarActionGroup } from '@/components/shell/sidebar-action-group'
import { useAppStore } from '@/stores/app-store'
import { useScheduleStore } from '@/stores/schedule-store'

/**
 * Schedules nav entry: a create action and a hint when there are no agents.
 * The list itself lives on the SchedulesManager page.  @surface view.schedules - Manage recurring agent prompts and their run status.
 */
export function SchedulesView(): React.JSX.Element {
  const hasBots = useAppStore((state) => state.bots.length > 0)
  const setCreateOpen = useScheduleStore((state) => state.setCreateOpen)

  return (
    <SidebarActionGroup
      groupLabel={label('module.schedules.name')}
      actionLabel={label('schedules.new')}
      icon={<PlusIcon />}
      disabled={!hasBots}
      hint={hasBots ? undefined : label('schedules.noAgents')}
      onClick={() => setCreateOpen(true)}
    />
  )
}

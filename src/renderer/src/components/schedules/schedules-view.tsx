import { PlusIcon } from 'lucide-react'
import { useEffect } from 'react'
import { label } from '../../../../shared/labels'
import { SidebarActionGroup } from '@/components/shell/sidebar-action-group'
import { useAppStore } from '@/stores/app-store'
import { useScheduleStore } from '@/stores/schedule-store'
import { useToolPresenceStore } from '@/stores/tool-presence-store'

/**
 * Schedules nav entry: a create action and a hint when there is no agent or
 * tool to run. The list itself lives on the SchedulesManager page.
 * @surface view.schedules - Manage recurring agent prompts or tool runs and their run status.
 */
export function SchedulesView(): React.JSX.Element {
  const hasBots = useAppStore((state) => state.bots.length > 0)
  const toolCount = useToolPresenceStore((state) => state.toolCount)
  const loadTools = useToolPresenceStore((state) => state.load)
  const setCreateOpen = useScheduleStore((state) => state.setCreateOpen)
  const canCreate = hasBots || (toolCount ?? 0) > 0

  useEffect(() => {
    void loadTools()
  }, [loadTools])

  return (
    <SidebarActionGroup
      groupLabel={label('module.schedules.name')}
      actionLabel={label('schedules.new')}
      icon={<PlusIcon />}
      disabled={!canCreate}
      hint={canCreate ? undefined : label('schedules.needAgentOrTool')}
      onClick={() => setCreateOpen(true)}
    />
  )
}

import { PlusIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar'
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
    <SidebarGroup>
      <SidebarGroupLabel>{label('module.schedules.name')}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              disabled={!hasBots}
              onClick={() => setCreateOpen(true)}
              tooltip={label('schedules.new')}
            >
              <PlusIcon />
              <span>{label('schedules.new')}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {!hasBots ? (
          <p className="px-2 pt-1 text-[11px] text-muted-foreground">
            {label('schedules.noAgents')}
          </p>
        ) : null}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

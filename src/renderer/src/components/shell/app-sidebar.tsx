import { PlusIcon, SettingsIcon } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail
} from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { SessionActions } from './session-actions'

/** Switch between sessions and open a new one. */
export function AppSidebar(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const sessions = useAppStore((state) => state.sessions)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const selectSession = useAppStore((state) => state.selectSession)
  const createSession = useAppStore((state) => state.createSession)
  const status = useAppStore((state) => state.status)
  const bot = bots.find((item) => item.id === activeBotID)

  return (
    <Sidebar collapsible="icon" className="border-r border-border/60">
      <SidebarHeader>
        <div className="flex min-w-0 items-center gap-2 px-2 py-1 group-data-[collapsible=icon]:px-0">
          <div
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white"
            style={{ backgroundColor: bot?.color ?? '#f97316' }}
          >
            {(bot?.name ?? 'A').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-sm font-medium">{bot?.name ?? 'Assistant'}</div>
            <div className="truncate text-[11px] text-muted-foreground">{status.status}</div>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Sessions</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={() => void createSession()} tooltip="New session">
                  <PlusIcon />
                  <span>New session</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {sessions.map((session) => (
                <SidebarMenuItem key={session.id} className="group/session flex items-center gap-1">
                  <SidebarMenuButton
                    className="min-w-0 flex-1"
                    isActive={session.id === activeSessionID}
                    onClick={() => void selectSession(session.id)}
                    tooltip={session.title}
                  >
                    <span className="truncate">{session.title}</span>
                  </SidebarMenuButton>
                  <div className="opacity-0 transition-opacity group-focus-within/session:opacity-100 group-hover/session:opacity-100">
                    <SessionActions session={session} />
                  </div>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Settings">
              <SettingsIcon />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

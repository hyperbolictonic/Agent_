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
import { SessionActions } from './session-actions'

/** List the active agent's sessions and start a new one. */
export function SessionsView(): React.JSX.Element {
  const sessions = useAppStore((state) => state.sessions)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const selectSession = useAppStore((state) => state.selectSession)
  const createSession = useAppStore((state) => state.createSession)

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label('module.sessions.name')}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => void createSession()} tooltip={label('sessions.new')}>
              <PlusIcon />
              <span>{label('sessions.new')}</span>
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
  )
}

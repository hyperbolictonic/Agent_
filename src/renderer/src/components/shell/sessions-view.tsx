import { PlusIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { filterSessions } from './session-filter'
import { SessionFilters } from './session-filters'
import { SessionRow } from './session-row'

/** List every agent's sessions with search and an agent filter. */
export function SessionsView(): React.JSX.Element {
  const sessions = useAppStore((state) => state.sessions)
  const bots = useAppStore((state) => state.bots)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const selectSession = useAppStore((state) => state.selectSession)
  const query = useAppStore((state) => state.sessionQuery)
  const setQuery = useAppStore((state) => state.setSessionQuery)
  const agentFilter = useAppStore((state) => state.sessionAgentFilter)
  const setAgentFilter = useAppStore((state) => state.setSessionAgentFilter)
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const visible = filterSessions(sessions, query, agentFilter)

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label('module.sessions.name')}</SidebarGroupLabel>
      <SessionFilters
        bots={bots}
        query={query}
        agentID={agentFilter}
        onQueryChange={setQuery}
        onAgentChange={setAgentFilter}
      />
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => setNewSessionOpen(true)}
              tooltip={label('sessions.new')}
            >
              <PlusIcon />
              <span>{label('sessions.new')}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {visible.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              bots={bots}
              active={session.id === activeSessionID}
              onSelect={() => void selectSession(session.id)}
            />
          ))}
        </SidebarMenu>
        {visible.length === 0 ? (
          <HintText>
            {sessions.length === 0 ? label('sessions.empty') : label('sessions.noMatch')}
          </HintText>
        ) : null}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

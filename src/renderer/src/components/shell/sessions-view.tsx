import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import { SidebarGroup, SidebarGroupContent, SidebarMenu } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { filterSessions } from './session-filter'
import { SessionFilters } from './session-filters'
import { SessionRow } from './session-row'

/** List every agent's sessions with search and an agent filter. */
export function SessionsView(): React.JSX.Element {
  const sessions = useAppStore((state) => state.sessions)
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const selectSession = useAppStore((state) => state.selectSession)
  const query = useAppStore((state) => state.sessionQuery)
  const setQuery = useAppStore((state) => state.setSessionQuery)
  const agentFilter = useAppStore((state) => state.sessionAgentFilter)
  const setAgentFilter = useAppStore((state) => state.setSessionAgentFilter)
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const setNewChatOpen = useAppStore((state) => state.setNewChatOpen)
  const visible = filterSessions(sessions, query, agentFilter)

  return (
    <SidebarGroup>
      <SessionFilters
        bots={bots}
        agents={agents}
        showOpenCodeAgents={showOpenCodeAgents}
        query={query}
        agentFilter={agentFilter}
        onQueryChange={setQuery}
        onAgentChange={setAgentFilter}
        onNewSession={() => setNewSessionOpen(true)}
        onNewChat={() => setNewChatOpen(true)}
      />
      <SidebarGroupContent>
        <SidebarMenu>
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
            {sessions.length === 0 ? (
              label('sessions.empty')
            ) : (
              <span className="flex flex-wrap items-center gap-1">
                {label('sessions.noMatch')}
                <Button
                  variant="link"
                  size="xs"
                  className="h-auto px-0"
                  onClick={() => {
                    setQuery('')
                    setAgentFilter(null)
                  }}
                >
                  {label('sessions.clearFilters')}
                </Button>
              </span>
            )}
          </HintText>
        ) : null}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

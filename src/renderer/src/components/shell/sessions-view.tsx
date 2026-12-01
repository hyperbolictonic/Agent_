import type { SessionSummary } from '../../../../shared/types'
import { SidebarGroup, SidebarGroupContent, SidebarMenu } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { filterByProject, filterSessions, sortSessions } from './session-filter'
import { SessionEmptyState } from './session-empty'
import { SessionFilters } from './session-filters'
import { sessionProjectIndex } from './session-projects'
import { SessionRow } from './session-row'

/** Every session in one list, with its project, sort, and project filter.  * @surface view.sessions - Sessions with project subtitles, sorting, and filters.
 */
export function SessionsView(): React.JSX.Element {
  const sessions = useAppStore((state) => state.sessions)
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const run = useAppStore((state) => state.run)
  const selectSession = useAppStore((state) => state.selectSession)
  const query = useAppStore((state) => state.sessionQuery)
  const setQuery = useAppStore((state) => state.setSessionQuery)
  const agentFilter = useAppStore((state) => state.sessionAgentFilter)
  const setAgentFilter = useAppStore((state) => state.setSessionAgentFilter)
  const projectFilter = useAppStore((state) => state.sessionProjectFilter)
  const setProjectFilter = useAppStore((state) => state.setSessionProjectFilter)
  const sort = useAppStore((state) => state.sessionSort)
  const setSort = useAppStore((state) => state.setSessionSort)
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const chats = useChatStore((state) => state.chats)
  const projects = useProjectStore((state) => state.projects)

  const { projectIDOf, projectNameOf } = sessionProjectIndex(projects, chats)
  const isActive = (session: SessionSummary): boolean =>
    run[session.id] === 'running' || session.id === activeSessionID
  const visible = sortSessions(
    filterByProject(filterSessions(sessions, query, agentFilter), projectFilter, projectIDOf),
    isActive,
    sort,
    projectNameOf
  )
  const filtering = query.trim() !== '' || agentFilter !== null || projectFilter !== null

  return (
    <SidebarGroup>
      <SessionFilters
        bots={bots}
        agents={agents}
        projects={projects}
        showOpenCodeAgents={showOpenCodeAgents}
        query={query}
        agentFilter={agentFilter}
        projectFilter={projectFilter}
        sort={sort}
        onQueryChange={setQuery}
        onAgentChange={setAgentFilter}
        onProjectChange={setProjectFilter}
        onSortChange={setSort}
        onNewSession={() => setNewSessionOpen(true)}
      />
      <SidebarGroupContent>
        <SidebarMenu>
          {visible.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              bots={bots}
              active={session.id === activeSessionID}
              running={run[session.id] === 'running'}
              detail={projectNameOf(session) || undefined}
              onSelect={() => void selectSession(session.id)}
            />
          ))}
        </SidebarMenu>
        {visible.length === 0 ? (
          <SessionEmptyState
            filtering={filtering}
            onClear={() => {
              setQuery('')
              setAgentFilter(null)
              setProjectFilter(null)
            }}
          />
        ) : null}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

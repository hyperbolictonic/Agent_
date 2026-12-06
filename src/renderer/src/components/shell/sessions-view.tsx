import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarGroup, SidebarGroupContent, SidebarMenu } from '@/components/ui/sidebar'
import { useAgentRoster } from '@/hooks/use-agent-roster'
import { useAppStore } from '@/stores/app-store'
import { EMPTY_SESSION_FACETS } from '@/stores/app-state'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { useReadStore } from '@/stores/read-store'
import { buildSessionList } from './session-list'
import { SessionEmptyState } from './session-empty'
import { SessionFilters } from './session-filters'
import { sessionProjectIndex } from './session-projects'
import { SessionRow } from './session-row'
import { sessionAttention, type SessionAttentionApi } from './session-attention'

function SessionRows({
  sessions,
  bots,
  activeSessionID,
  attention,
  projectNameOf,
  onSelect
}: {
  sessions: SessionSummary[]
  bots: Bot[]
  activeSessionID: string | null
  attention: SessionAttentionApi
  projectNameOf: (session: SessionSummary) => string
  onSelect: (sessionID: string) => void
}): React.JSX.Element {
  return (
    <SidebarMenu>
      {sessions.map((session) => (
        <SessionRow
          key={session.id}
          session={session}
          bots={bots}
          active={session.id === activeSessionID}
          running={attention.isRunning(session)}
          attention={attention.attentionOf(session)}
          detail={projectNameOf(session) || undefined}
          onSelect={() => onSelect(session.id)}
        />
      ))}
    </SidebarMenu>
  )
}

/** Every session in one list, with its project, sort, and faceted filters.  * @surface view.sessions - Sessions with project subtitles, sorting, and filters.
 */
export function SessionsView(): React.JSX.Element {
  const sessions = useAppStore((state) => state.sessions)
  const roster = useAgentRoster()
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const run = useAppStore((state) => state.run)
  const approvals = useAppStore((state) => state.approvals)
  const selectSession = useAppStore((state) => state.selectSession)
  const query = useAppStore((state) => state.sessionQuery)
  const setQuery = useAppStore((state) => state.setSessionQuery)
  const facets = useAppStore((state) => state.sessionFacets)
  const setFacets = useAppStore((state) => state.setSessionFacets)
  const sort = useAppStore((state) => state.sessionSort)
  const setSort = useAppStore((state) => state.setSessionSort)
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const chats = useChatStore((state) => state.chats)
  const projects = useProjectStore((state) => state.projects)
  const lastReadAt = useReadStore((state) => state.lastReadAt)
  const finishedAt = useReadStore((state) => state.finishedAt)

  const attention = sessionAttention({
    activeSessionID,
    run,
    approvals,
    lastReadAt,
    finishedAt
  })
  const { visible, filtering } = buildSessionList({
    sessions,
    chats,
    projects,
    query,
    facets,
    sort,
    attention
  })
  const { projectNameOf } = sessionProjectIndex(projects, chats)

  const clearFilters = (): void => {
    setQuery('')
    setFacets(EMPTY_SESSION_FACETS)
  }

  return (
    <SidebarGroup>
      <SessionFilters
        bots={roster.bots}
        agents={roster.agents}
        projects={projects}
        showOpenCodeAgents={roster.showOpenCodeAgents}
        query={query}
        facets={facets}
        sort={sort}
        onQueryChange={setQuery}
        onFacetsChange={setFacets}
        onSortChange={setSort}
        onNewSession={() => setNewSessionOpen(true)}
      />
      <SidebarGroupContent>
        <SessionRows
          sessions={visible}
          bots={roster.bots}
          activeSessionID={activeSessionID}
          attention={attention}
          projectNameOf={projectNameOf}
          onSelect={(sessionID) => void selectSession(sessionID)}
        />
        {visible.length === 0 ? (
          <SessionEmptyState filtering={filtering} onClear={clearFilters} />
        ) : null}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarGroup, SidebarGroupContent } from '@/components/ui/sidebar'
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
import { sessionAttention, type SessionAttentionApi } from './session-attention'
import { SessionThreadList } from './session-thread-row'
import { buildSessionThreads, type SessionThreadResult } from './session-threads'

/** The filters and rows the Sessions view lays out. */
interface SessionsViewState {
  filters: React.ComponentProps<typeof SessionFilters>
  body: React.ComponentProps<typeof SessionListBody>
}

/** Read the stores once and derive the flat list, thread forest and filters. */
function useSessionsView(): SessionsViewState {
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
  const expandedSessions = useAppStore((state) => state.expandedSessions)
  const setSessionExpanded = useAppStore((state) => state.setSessionExpanded)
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
  const threads = buildSessionThreads({
    sessions,
    ordered: visible,
    filtering,
    expanded: expandedSessions
  })

  const clearFilters = (): void => {
    setQuery('')
    setFacets(EMPTY_SESSION_FACETS)
  }

  return {
    filters: {
      bots: roster.bots,
      agents: roster.agents,
      projects,
      showOpenCodeAgents: roster.showOpenCodeAgents,
      query,
      facets,
      sort,
      onQueryChange: setQuery,
      onFacetsChange: setFacets,
      onSortChange: setSort,
      onNewSession: () => setNewSessionOpen(true)
    },
    body: {
      nodes: threads.roots,
      bots: roster.bots,
      activeSessionID,
      attention,
      detailOf: (session) => projectNameOf(session) || undefined,
      expanded: threads.expanded,
      onToggle: (sessionID) => setSessionExpanded(sessionID, !threads.expanded.has(sessionID)),
      onSelect: (sessionID) => void selectSession(sessionID),
      empty: visible.length === 0,
      filtering,
      onClear: clearFilters
    }
  }
}

/** Every session in one list, with its project, sort, and faceted filters.  * @surface view.sessions - Sessions with project subtitles, sorting, and filters.
 */
export function SessionsView(): React.JSX.Element {
  const view = useSessionsView()
  return (
    <SidebarGroup>
      <SessionFilters {...view.filters} />
      <SidebarGroupContent>
        <SessionListBody {...view.body} />
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

/** The thread rows, or the empty state when no session matches. */
function SessionListBody({
  nodes,
  bots,
  activeSessionID,
  attention,
  detailOf,
  expanded,
  onToggle,
  onSelect,
  empty,
  filtering,
  onClear
}: {
  nodes: SessionThreadResult['roots']
  bots: Bot[]
  activeSessionID: string | null
  attention: SessionAttentionApi
  detailOf: (session: SessionSummary) => string | undefined
  expanded: SessionThreadResult['expanded']
  onToggle: (sessionID: string) => void
  onSelect: (sessionID: string) => void
  empty: boolean
  filtering: boolean
  onClear: () => void
}): React.JSX.Element {
  return (
    <>
      <SessionThreadList
        nodes={nodes}
        bots={bots}
        activeSessionID={activeSessionID}
        attention={attention}
        detailOf={detailOf}
        expanded={expanded}
        onToggle={onToggle}
        onSelect={onSelect}
      />
      {empty ? <SessionEmptyState filtering={filtering} onClear={onClear} /> : null}
    </>
  )
}

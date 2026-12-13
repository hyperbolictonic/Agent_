import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarGroup, SidebarGroupContent } from '@/components/ui/sidebar'
import { useAgentRoster } from '@/hooks/use-agent-roster'
import { useAppStore } from '@/stores/app-store'
import { EMPTY_SESSION_FACETS } from '@/stores/app-state'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { useReadStore } from '@/stores/read-store'
import { buildSessionList, rootSessions } from './session-list'
import { SessionEmptyState } from './session-empty'
import { SessionFilters } from './session-filters'
import { sessionProjectIndex } from './session-projects'
import { SessionRowList } from './session-row'
import { sessionAttention, type SessionAttentionApi } from './session-attention'

/** The filters and rows the Sessions view lays out. */
interface SessionsViewState {
  filters: React.ComponentProps<typeof SessionFilters>
  body: React.ComponentProps<typeof SessionListBody>
}

/** Read the stores once and derive the root rows and the filters. */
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
      rows: rootSessions(visible),
      bots: roster.bots,
      activeSessionID,
      attention,
      detailOf: (session) => projectNameOf(session) || undefined,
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

/** The root session rows, or the empty state when no session matches. */
function SessionListBody({
  rows,
  bots,
  activeSessionID,
  attention,
  detailOf,
  onSelect,
  empty,
  filtering,
  onClear
}: {
  rows: SessionSummary[]
  bots: Bot[]
  activeSessionID: string | null
  attention: SessionAttentionApi
  detailOf: (session: SessionSummary) => string | undefined
  onSelect: (sessionID: string) => void
  empty: boolean
  filtering: boolean
  onClear: () => void
}): React.JSX.Element {
  return (
    <>
      <SessionRowList
        rows={rows}
        bots={bots}
        activeSessionID={activeSessionID}
        attention={attention}
        detailOf={detailOf}
        onSelect={onSelect}
      />
      {empty ? <SessionEmptyState filtering={filtering} onClear={onClear} /> : null}
    </>
  )
}

import { useState } from 'react'
import type { SessionSummary } from '../../../../shared/types'
import { SidebarGroup, SidebarGroupContent } from '@/components/ui/sidebar'
import { ProjectCreateDialog } from '@/components/settings/project-create-dialog'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { SessionEmptyState } from './session-empty'
import { SessionFilters } from './session-filters'
import { SessionTreeList } from './session-tree-list'
import { buildSessionTree } from './session-tree'

/** Remembers which project groups the user collapsed. */
function useCollapsedProjects(): {
  collapsed: Set<string>
  toggle: (id: string) => void
  expand: (id: string) => void
} {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  return {
    collapsed,
    toggle: (id) =>
      setCollapsed((current) => {
        const next = new Set(current)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      }),
    expand: (id) =>
      setCollapsed((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
  }
}

/** Browse loose sessions and project sessions in one navigator.  * @surface view.sessions - Sessions and projects with search, quick creation, and activity markers.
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
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const chats = useChatStore((state) => state.chats)
  const projects = useProjectStore((state) => state.projects)
  const { collapsed, toggle, expand } = useCollapsedProjects()
  const [creating, setCreating] = useState(false)

  const isActive = (session: SessionSummary): boolean =>
    run[session.id] === 'running' || session.id === activeSessionID
  const items = buildSessionTree({ sessions, chats, projects, query, agentFilter, isActive })
  const filtering = query.trim() !== '' || agentFilter !== null

  const select = (session: SessionSummary): void => {
    void selectSession(session.id)
  }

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
        onNewProject={() => setCreating(true)}
      />
      <SidebarGroupContent>
        <SessionTreeList
          items={items}
          chats={chats}
          bots={bots}
          activeSessionID={activeSessionID}
          run={run}
          filtering={filtering}
          collapsed={collapsed}
          onToggle={toggle}
          onSelect={select}
        />
        {items.length === 0 ? (
          <SessionEmptyState
            filtering={filtering}
            onClear={() => {
              setQuery('')
              setAgentFilter(null)
            }}
          />
        ) : null}
      </SidebarGroupContent>
      <ProjectCreateDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(project) => expand(project.id)}
      />
    </SidebarGroup>
  )
}

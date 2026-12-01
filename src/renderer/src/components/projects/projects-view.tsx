import { FolderPlusIcon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import { HintText, SearchField } from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { ProjectCreateDialog } from '@/components/settings/project-create-dialog'
import { Button } from '@/components/ui/button'
import { SidebarGroup, SidebarGroupContent, SidebarGroupLabel } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { ProjectGroup } from './project-group'
import { groupProjectSessions } from './project-groups'

function ProjectsHeader({
  query,
  onQueryChange,
  onNew
}: {
  query: string
  onQueryChange: (query: string) => void
  onNew: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1 pb-1">
      <div className="flex items-center gap-1">
        <SidebarGroupLabel className="flex-1">{label('module.projects.name')}</SidebarGroupLabel>
        <Button variant="ghost" size="icon-sm" aria-label={label('projects.new')} onClick={onNew}>
          <FolderPlusIcon />
        </Button>
      </div>
      <SearchField
        className="px-2"
        value={query}
        onChange={onQueryChange}
        labelText={label('projects.search')}
        clearLabel={label('sessions.search.clear')}
      />
    </div>
  )
}

function ProjectsError({ error }: { error: string | null }): React.JSX.Element | null {
  if (!error) return null
  return (
    <div role="alert" className="p-2">
      <HintText tone="danger">{error}</HintText>
    </div>
  )
}

function ProjectsEmpty({
  hasProjects,
  onClear
}: {
  hasProjects: boolean
  onClear: () => void
}): React.JSX.Element {
  if (!hasProjects) return <HintText>{label('projects.empty')}</HintText>

  return (
    <HintText>
      <span className="flex flex-wrap items-center gap-1">
        {label('projects.noMatch')}
        <Button variant="link" size="xs" className="h-auto px-0" onClick={onClear}>
          {label('sessions.clearFilters')}
        </Button>
      </span>
    </HintText>
  )
}

function DeleteProjectDialog({
  project,
  onOpenChange,
  onConfirm
}: {
  project: Project | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}): React.JSX.Element {
  return (
    <ConfirmDialog
      open={Boolean(project)}
      title={label('projects.delete')}
      description={label('projects.deleteConfirm')}
      confirmLabel={label('projects.delete')}
      cancelLabel={label('common.cancel')}
      destructive
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    />
  )
}

/** Local view state: search, collapsed groups, and the open dialogs. */
function useProjectsViewState(): {
  query: string
  setQuery: (query: string) => void
  collapsed: Set<string>
  toggle: (id: string) => void
  expand: (id: string) => void
  creating: boolean
  setCreating: (open: boolean) => void
  deleting: Project | null
  setDeleting: (project: Project | null) => void
} {
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Project | null>(null)

  return {
    query,
    setQuery,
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
      }),
    creating,
    setCreating,
    deleting,
    setDeleting
  }
}

/** Project folders with their sessions nested, plus project management.  * @surface view.projects - Project folders, nested sessions, and management actions.
 */
export function ProjectsView(): React.JSX.Element {
  const projects = useProjectStore((state) => state.projects)
  const error = useProjectStore((state) => state.error)
  const removeProject = useProjectStore((state) => state.remove)
  const sessions = useAppStore((state) => state.sessions)
  const bots = useAppStore((state) => state.bots)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const run = useAppStore((state) => state.run)
  const selectSession = useAppStore((state) => state.selectSession)
  const setSettingsSection = useAppStore((state) => state.setSettingsSection)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const chats = useChatStore((state) => state.chats)
  const view = useProjectsViewState()

  const isActive = (session: (typeof sessions)[number]): boolean =>
    run[session.id] === 'running' || session.id === activeSessionID
  const groups = groupProjectSessions({
    projects,
    sessions,
    chats,
    query: view.query,
    isActive
  })

  const manage = (): void => {
    setSettingsSection('projects')
    setSettingsOpen(true)
  }

  return (
    <SidebarGroup>
      <ProjectsHeader
        query={view.query}
        onQueryChange={view.setQuery}
        onNew={() => view.setCreating(true)}
      />
      <SidebarGroupContent>
        <ProjectsError error={error} />
        {groups.length === 0 ? (
          <ProjectsEmpty hasProjects={projects.length > 0} onClear={() => view.setQuery('')} />
        ) : (
          <div className="flex flex-col gap-0.5">
            {groups.map((group) => (
              <ProjectGroup
                key={group.project.id}
                project={group.project}
                sessions={group.sessions}
                chats={chats}
                bots={bots}
                activeSessionID={activeSessionID}
                run={run}
                open={view.query.trim() !== '' || !view.collapsed.has(group.project.id)}
                onToggle={() => view.toggle(group.project.id)}
                onSelect={(session) => void selectSession(session.id)}
                onManage={manage}
                onDelete={() => view.setDeleting(group.project)}
              />
            ))}
          </div>
        )}
      </SidebarGroupContent>
      <ProjectCreateDialog
        open={view.creating}
        onOpenChange={view.setCreating}
        onCreated={(project) => view.expand(project.id)}
      />
      <DeleteProjectDialog
        project={view.deleting}
        onOpenChange={(open) => {
          if (!open) view.setDeleting(null)
        }}
        onConfirm={() => {
          const target = view.deleting
          view.setDeleting(null)
          if (target) void removeProject(target.id)
        }}
      />
    </SidebarGroup>
  )
}

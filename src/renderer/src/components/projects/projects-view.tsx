import { FolderPlusIcon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import { HintText, SearchField } from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { ProjectCreateDialog } from '@/components/settings/project-create-dialog'
import { Button } from '@/components/ui/button'
import { SidebarGroup, SidebarGroupContent } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { useReadStore } from '@/stores/read-store'
import { sessionAttention } from '@/components/shell/session-attention'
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
    <div className="flex items-center gap-1 px-2 pb-1">
      <SearchField
        className="flex-1"
        value={query}
        onChange={onQueryChange}
        labelText={label('projects.search')}
        clearLabel={label('sessions.search.clear')}
      />
      <Button variant="ghost" size="icon-sm" aria-label={label('projects.new')} onClick={onNew}>
        <FolderPlusIcon />
      </Button>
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

function ProjectDialogs({
  creating,
  setCreating,
  deleting,
  setDeleting,
  expand,
  remove
}: {
  creating: boolean
  setCreating: (open: boolean) => void
  deleting: Project | null
  setDeleting: (project: Project | null) => void
  expand: (id: string) => void
  remove: (id: string) => Promise<void>
}): React.JSX.Element {
  return (
    <>
      <ProjectCreateDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(project) => expand(project.id)}
      />
      <DeleteProjectDialog
        project={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        onConfirm={() => {
          const target = deleting
          setDeleting(null)
          if (target) void remove(target.id)
        }}
      />
    </>
  )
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
  const approvals = useAppStore((state) => state.approvals)
  const selectSession = useAppStore((state) => state.selectSession)
  const setSettingsSection = useAppStore((state) => state.setSettingsSection)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const chats = useChatStore((state) => state.chats)
  const lastReadAt = useReadStore((state) => state.lastReadAt)
  const finishedAt = useReadStore((state) => state.finishedAt)
  const view = useProjectsViewState()

  const attention = sessionAttention({ activeSessionID, run, approvals, lastReadAt, finishedAt })
  const groups = groupProjectSessions({
    projects,
    sessions,
    chats,
    query: view.query,
    isActive: attention.isActive,
    recentAt: attention.recentAt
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
                attentionOf={attention.attentionOf}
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
      <ProjectDialogs
        creating={view.creating}
        setCreating={view.setCreating}
        deleting={view.deleting}
        setDeleting={view.setDeleting}
        expand={view.expand}
        remove={removeProject}
      />
    </SidebarGroup>
  )
}

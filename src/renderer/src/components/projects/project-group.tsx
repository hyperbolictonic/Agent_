import {
  ChevronRightIcon,
  FolderIcon,
  MoreHorizontalIcon,
  SettingsIcon,
  Trash2Icon
} from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { HintText, MetaText } from '@/components/common'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SidebarMenu } from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SessionRow } from '@/components/shell/session-row'
import { ReviewAction } from '@/components/shell/review-action'
import { StatusMark, type SessionAttention } from '@/components/shell/status-mark'
import { ProjectSchedules } from './project-schedules'

function ProjectActions({
  project,
  onManage,
  onDelete
}: {
  project: Project
  onManage: () => void
  onDelete: () => void
}): React.JSX.Element {
  const actionLabel = label('projects.actionsFor', { name: project.name })

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              aria-label={actionLabel}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <MoreHorizontalIcon className="size-4" />
            </DropdownMenuTrigger>
          }
        />
        <TooltipContent>{actionLabel}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onManage}>
          <SettingsIcon />
          {label('projects.manage')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onDelete}>
          <Trash2Icon />
          {label('projects.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** "2 agents · 1 team" for the project's own roster, or empty when it has none. */
/** The roster line for a project: agents, teams, both, or nothing. */
export function rosterSummary(project: Project): string {
  const agents = project.agents?.length ?? 0
  const teams = project.teams?.length ?? 0
  const parts: string[] = []

  if (agents > 0) {
    parts.push(
      label(agents === 1 ? 'projects.roster.agentsOne' : 'projects.roster.agents', {
        count: agents
      })
    )
  }
  if (teams > 0) {
    parts.push(
      label(teams === 1 ? 'projects.roster.teamsOne' : 'projects.roster.teams', {
        count: teams
      })
    )
  }

  return parts.join(' · ')
}

/** A project folder with its sessions nested underneath and management actions. */
export function ProjectGroup({
  project,
  sessions,
  chats,
  bots,
  activeSessionID,
  run,
  attentionOf,
  open,
  onToggle,
  onSelect,
  onManage,
  onDelete
}: {
  project: Project
  sessions: SessionSummary[]
  chats: Chat[]
  bots: Bot[]
  activeSessionID: string | null
  run: Record<string, string>
  attentionOf: (session: SessionSummary) => SessionAttention | undefined
  open: boolean
  onToggle: () => void
  onSelect: (session: SessionSummary) => void
  onManage: () => void
  onDelete: () => void
}): React.JSX.Element {
  const running = sessions.some((session) => run[session.id] === 'running')
  const roster = rosterSummary(project)
  const selected = sessions.some((session) => session.id === activeSessionID)
  const attention = sessions.reduce<SessionAttention | undefined>((current, session) => {
    const next = attentionOf(session)
    if (next === 'approval') return 'approval'
    if (next === 'failed' && current !== 'approval') return 'failed'
    if (next === 'unread' && !current) return 'unread'
    return current
  }, undefined)
  const reviewTarget =
    sessions.find((session) => attentionOf(session) === 'approval') ??
    sessions.find((session) => attentionOf(session) === 'unread')

  return (
    <div>
      <div className="group/project flex items-center gap-1">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50',
            selected && 'bg-muted/40'
          )}
        >
          <ChevronRightIcon
            className={cn(
              'size-3.5 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-90'
            )}
          />
          <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{project.name}</span>
            {roster ? <MetaText className="truncate">{roster}</MetaText> : null}
          </span>
          <StatusMark attention={attention} running={running} />
          <span className="shrink-0 text-[10px] text-muted-foreground">{sessions.length}</span>
        </button>
        {reviewTarget ? (
          <ReviewAction
            title={reviewTarget.title}
            question={attentionOf(reviewTarget) === 'approval'}
            onOpen={() => onSelect(reviewTarget)}
          />
        ) : null}
        <div className="pointer-events-none opacity-0 transition-opacity group-hover/project:pointer-events-auto group-hover/project:opacity-100 group-focus-within/project:pointer-events-auto group-focus-within/project:opacity-100">
          <ProjectActions project={project} onManage={onManage} onDelete={onDelete} />
        </div>
      </div>
      {open ? (
        sessions.length > 0 ? (
          <div className="ms-4 border-s border-border/60 ps-1">
            <SidebarMenu>
              {sessions.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  bots={bots}
                  active={session.id === activeSessionID}
                  running={run[session.id] === 'running'}
                  attention={attentionOf(session)}
                  detail={chats.find((chat) => chat.sessionID === session.id)?.projectTeamName}
                  onSelect={() => onSelect(session)}
                />
              ))}
            </SidebarMenu>
          </div>
        ) : (
          <HintText className="ms-8 p-1 text-[11px]">{label('projects.sessions.empty')}</HintText>
        )
      ) : null}
      {open ? <ProjectSchedules projectID={project.id} /> : null}
    </div>
  )
}

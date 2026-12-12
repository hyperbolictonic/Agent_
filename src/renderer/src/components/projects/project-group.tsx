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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ReviewAction } from '@/components/shell/review-action'
import { SessionThreadList } from '@/components/shell/session-thread-row'
import { buildSessionThreads } from '@/components/shell/session-threads'
import { worstAttention, type SessionAttentionApi } from '@/components/shell/session-attention'
import { StatusMark, type SessionAttention } from '@/components/shell/status-mark'
import { useAppStore } from '@/stores/app-store'
import { ProjectSchedules } from './project-schedules'
import { rosterSummary } from './project-roster'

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

/** The project's own row: disclosure, folder, roster line, status mark and actions. */
function ProjectHeader({
  project,
  roster,
  mark,
  running,
  count,
  selected,
  open,
  reviewTarget,
  reviewQuestion,
  onToggle,
  onReview,
  onManage,
  onDelete
}: {
  project: Project
  roster: string
  mark?: SessionAttention
  running: boolean
  count: number
  selected: boolean
  open: boolean
  reviewTarget: SessionSummary | null
  reviewQuestion: boolean
  onToggle: () => void
  onReview: () => void
  onManage: () => void
  onDelete: () => void
}): React.JSX.Element {
  return (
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
        <StatusMark attention={mark} running={running} />
        <span className="shrink-0 text-[10px] text-muted-foreground">{count}</span>
      </button>
      {reviewTarget ? (
        <ReviewAction title={reviewTarget.title} question={reviewQuestion} onOpen={onReview} />
      ) : null}
      <div className="pointer-events-none opacity-0 transition-opacity group-hover/project:pointer-events-auto group-hover/project:opacity-100 group-focus-within/project:pointer-events-auto group-focus-within/project:opacity-100">
        <ProjectActions project={project} onManage={onManage} onDelete={onDelete} />
      </div>
    </div>
  )
}

/** A project folder with its sessions threaded underneath and management actions. */
export function ProjectGroup({
  project,
  sessions,
  chats,
  bots,
  activeSessionID,
  attention,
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
  attention: SessionAttentionApi
  open: boolean
  onToggle: () => void
  onSelect: (sessionID: string) => void
  onManage: () => void
  onDelete: () => void
}): React.JSX.Element {
  const expandedSessions = useAppStore((state) => state.expandedSessions)
  const setSessionExpanded = useAppStore((state) => state.setSessionExpanded)
  // Same forest and the same shared expansion map as the Sessions view, so a
  // thread opened in one column is open in the other. A parent outside this
  // project is not in the group, so its child correctly becomes a root here.
  const threads = buildSessionThreads({
    sessions,
    ordered: sessions,
    filtering: false,
    expanded: expandedSessions
  })
  const approvalTarget = sessions.find((session) => attention.attentionOf(session) === 'approval')
  const reviewTarget =
    approvalTarget ??
    sessions.find((session) => attention.attentionOf(session) === 'unread') ??
    null

  return (
    <div>
      <ProjectHeader
        project={project}
        roster={rosterSummary(project)}
        mark={worstAttention(sessions.map((session) => attention.attentionOf(session)))}
        running={sessions.some((session) => attention.isRunning(session))}
        count={sessions.length}
        selected={sessions.some((session) => session.id === activeSessionID)}
        open={open}
        reviewTarget={reviewTarget}
        reviewQuestion={approvalTarget !== undefined}
        onToggle={onToggle}
        onReview={() => {
          if (reviewTarget) onSelect(reviewTarget.id)
        }}
        onManage={onManage}
        onDelete={onDelete}
      />
      {open ? (
        sessions.length > 0 ? (
          <div className="ms-4 border-s border-border/60 ps-1">
            <SessionThreadList
              nodes={threads.roots}
              bots={bots}
              activeSessionID={activeSessionID}
              attention={attention}
              detailOf={(session) =>
                chats.find((chat) => chat.sessionID === session.id)?.projectTeamName
              }
              expanded={threads.expanded}
              onToggle={(sessionID) =>
                setSessionExpanded(sessionID, !threads.expanded.has(sessionID))
              }
              onSelect={onSelect}
            />
          </div>
        ) : (
          <HintText className="ms-8 p-1 text-[11px]">{label('projects.sessions.empty')}</HintText>
        )
      ) : null}
      {open ? <ProjectSchedules projectID={project.id} /> : null}
    </div>
  )
}

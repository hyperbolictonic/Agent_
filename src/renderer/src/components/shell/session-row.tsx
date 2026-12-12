import { BellIcon, BotIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { Grow } from '@/components/common'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { agentIconFor } from '@/lib/agent-icons'
import { useAppStore } from '@/stores/app-store'
import { unreadCount, unreadForSession, useScheduleStore } from '@/stores/schedule-store'
import { AgentAvatar } from './agent-avatar'
import { ReviewAction } from './review-action'
import { SessionActions } from './session-actions'
import { StatusMark, type SessionAttention } from './status-mark'

/** The muted second line: a project or agent name, plus the visible thread count. */
function RowDetail({
  detail,
  childCount
}: {
  detail?: string
  childCount: number
}): React.JSX.Element | null {
  if (!detail && childCount === 0) return null
  const count =
    childCount > 0
      ? label(childCount === 1 ? 'threads.childCountOne' : 'threads.childCount', {
          count: childCount
        })
      : ''
  return (
    <span className="flex min-w-0 items-center gap-1 text-[10px] text-muted-foreground">
      {detail ? <span className="truncate">{detail}</span> : null}
      {detail && count ? <span aria-hidden="true">·</span> : null}
      {count ? <span className="shrink-0">{count}</span> : null}
    </span>
  )
}

/** The unread bell, review shortcut and hover actions at the end of a row. */
function RowActions({
  session,
  active,
  attention,
  unreadTotal,
  onOpenLog,
  onSelect
}: {
  session: SessionSummary
  active: boolean
  attention?: SessionAttention
  unreadTotal: number
  onOpenLog: () => void
  onSelect: () => void
}): React.JSX.Element {
  return (
    <>
      {unreadTotal > 0 ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label('schedules.unreadFor', { count: unreadTotal })}
          title={label('schedules.unread', { count: unreadTotal })}
          onClick={onOpenLog}
        >
          <BellIcon />
        </Button>
      ) : null}
      {!active && (attention === 'unread' || attention === 'approval') ? (
        <ReviewAction title={session.title} question={attention === 'approval'} onOpen={onSelect} />
      ) : null}
      <div className="pointer-events-none opacity-0 transition-opacity group-hover/session:pointer-events-auto group-hover/session:opacity-100 group-focus-within/session:pointer-events-auto group-focus-within/session:opacity-100">
        <SessionActions session={session} />
      </div>
    </>
  )
}

/** One session row with its agent icon and hover actions. */
export function SessionRow({
  session,
  bots,
  active,
  running,
  attention,
  detail,
  depth = 0,
  context = false,
  childCount = 0,
  disclosure,
  subtree,
  onSelect
}: {
  session: SessionSummary
  bots: Bot[]
  active: boolean
  running: boolean
  attention?: SessionAttention
  /** The project or team the session belongs to; child rows show their agent instead. */
  detail?: string
  /** Nesting depth, 0 for a top-level session. Goes in the accessible description. */
  depth?: number
  /** True when the row is only shown as the path to a filtered descendant. */
  context?: boolean
  /** Direct children that are currently visible, for the second line. */
  childCount?: number
  /** The thread chevron, a sibling of the row button rather than nested inside it. */
  disclosure?: React.ReactNode
  /** Nested rows, rendered below this row inside the same list item. */
  subtree?: React.ReactNode
  onSelect: () => void
}): React.JSX.Element {
  const bot = bots.find((item) => item.id === session.botID)
  const schedules = useScheduleStore((state) => state.schedules)
  const openLog = useScheduleStore((state) => state.openLog)
  const setSidebarView = useAppStore((state) => state.setSidebarView)
  const unread = unreadForSession(schedules, session.id)
  const unreadTotal = unread.reduce((count, schedule) => count + unreadCount(schedule), 0)
  const secondLine = depth > 0 ? (session.agent ?? bot?.name) : detail
  const nested = Boolean(secondLine) || childCount > 0
  const description = [
    depth > 0 ? label('threads.depth', { depth }) : '',
    context ? label('threads.contextAncestor') : ''
  ]
    .filter(Boolean)
    .join(' ')
  const descriptionID = `session-thread-description-${session.id}`

  const openScheduledLog = (): void => {
    const target = unread[0]
    if (!target) return
    setSidebarView('schedules')
    openLog(target.id)
  }

  return (
    <SidebarMenuItem className="group/session">
      <div className="flex items-center gap-1">
        {disclosure}
        <SidebarMenuButton
          className={cn('basis-0 flex-1 min-w-0', nested && 'h-auto py-1')}
          isActive={active}
          onClick={onSelect}
          tooltip={session.title}
          aria-describedby={description ? descriptionID : undefined}
        >
          {bot ? (
            <AgentAvatar
              name={bot.name}
              color={bot.color}
              src={agentIconFor(bot.avatar)}
              background={bot.avatarBackground}
            />
          ) : (
            <Avatar size="sm" aria-label={label('sessions.unknownAgent')}>
              <AvatarFallback>
                <BotIcon className="size-3" />
              </AvatarFallback>
            </Avatar>
          )}
          <StatusMark attention={attention} running={running} />
          <Grow>
            <span className="block truncate">{session.title}</span>
            <RowDetail detail={secondLine} childCount={childCount} />
          </Grow>
        </SidebarMenuButton>
        {description ? (
          <span id={descriptionID} className="sr-only">
            {description}
          </span>
        ) : null}
        <RowActions
          session={session}
          active={active}
          attention={attention}
          unreadTotal={unreadTotal}
          onOpenLog={openScheduledLog}
          onSelect={onSelect}
        />
      </div>
      {subtree}
    </SidebarMenuItem>
  )
}

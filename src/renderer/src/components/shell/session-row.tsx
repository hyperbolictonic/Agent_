import { BellIcon, BotIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { Grow } from '@/components/common'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { agentIconFor } from '@/lib/agent-icons'
import { useAppStore } from '@/stores/app-store'
import { unreadCount, unreadForSession, useScheduleStore } from '@/stores/schedule-store'
import { AgentAvatar } from './agent-avatar'
import { ReviewAction } from './review-action'
import { SessionActions } from './session-actions'
import type { SessionAttentionApi } from './session-attention'
import { StatusMark, type SessionAttention } from './status-mark'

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

/**
 * One root session row with its agent icon and hover actions. Threads are not
 * rows: a thread belongs to the conversation strip, so this row never nests.
 */
export function SessionRow({
  session,
  bots,
  active,
  running,
  attention,
  detail,
  onSelect
}: {
  session: SessionSummary
  bots: Bot[]
  active: boolean
  running: boolean
  attention?: SessionAttention
  /** The project or team the session belongs to, on the muted second line. */
  detail?: string
  onSelect: () => void
}): React.JSX.Element {
  const bot = bots.find((item) => item.id === session.botID)
  const schedules = useScheduleStore((state) => state.schedules)
  const openLog = useScheduleStore((state) => state.openLog)
  const setSidebarView = useAppStore((state) => state.setSidebarView)
  const unread = unreadForSession(schedules, session.id)
  const unreadTotal = unread.reduce((count, schedule) => count + unreadCount(schedule), 0)

  const openScheduledLog = (): void => {
    const target = unread[0]
    if (!target) return
    setSidebarView('schedules')
    openLog(target.id)
  }

  return (
    <SidebarMenuItem className="group/session">
      <div className="flex items-center gap-1">
        <SidebarMenuButton
          className={cn('basis-0 flex-1 min-w-0', detail && 'h-auto py-1')}
          isActive={active}
          onClick={onSelect}
          tooltip={session.title}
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
            {detail ? (
              <span className="block truncate text-[10px] text-muted-foreground">{detail}</span>
            ) : null}
          </Grow>
        </SidebarMenuButton>
        <RowActions
          session={session}
          active={active}
          attention={attention}
          unreadTotal={unreadTotal}
          onOpenLog={openScheduledLog}
          onSelect={onSelect}
        />
      </div>
    </SidebarMenuItem>
  )
}

/**
 * The root rows of a session column. Both columns show roots and only roots, so
 * the list, its attention marks and its subtitles are spelled once.
 */
export function SessionRowList({
  rows,
  bots,
  activeSessionID,
  attention,
  detailOf,
  onSelect
}: {
  rows: SessionSummary[]
  bots: Bot[]
  activeSessionID: string | null
  attention: SessionAttentionApi
  /** The project or team line for one row, when it has one. */
  detailOf: (session: SessionSummary) => string | undefined
  onSelect: (sessionID: string) => void
}): React.JSX.Element {
  return (
    <SidebarMenu>
      {rows.map((session) => (
        <SessionRow
          key={session.id}
          session={session}
          bots={bots}
          active={session.id === activeSessionID}
          running={attention.isRunning(session)}
          attention={attention.attentionOf(session)}
          detail={detailOf(session)}
          onSelect={() => onSelect(session.id)}
        />
      ))}
    </SidebarMenu>
  )
}

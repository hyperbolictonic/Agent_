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

/** One session row with its agent icon and hover actions. */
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
    <SidebarMenuItem className="group/session flex items-center gap-1">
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
      {unreadTotal > 0 ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label('schedules.unreadFor', { count: unreadTotal })}
          title={label('schedules.unread', { count: unreadTotal })}
          onClick={openScheduledLog}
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
    </SidebarMenuItem>
  )
}

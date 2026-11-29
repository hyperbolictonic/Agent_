import { BotIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { agentIconFor } from '@/lib/agent-icons'
import { AgentAvatar } from './agent-avatar'
import { SessionActions } from './session-actions'

/** One session row with its agent icon and hover actions. */
export function SessionRow({
  session,
  bots,
  active,
  onSelect
}: {
  session: SessionSummary
  bots: Bot[]
  active: boolean
  onSelect: () => void
}): React.JSX.Element {
  const bot = bots.find((item) => item.id === session.botID)

  return (
    <SidebarMenuItem className="group/session flex items-center gap-1">
      <SidebarMenuButton
        className="basis-0 flex-1 min-w-0"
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
        <span className="truncate">{session.title}</span>
      </SidebarMenuButton>
      <div className="pointer-events-none opacity-0 transition-opacity group-hover/session:pointer-events-auto group-hover/session:opacity-100 group-focus-within/session:pointer-events-auto group-focus-within/session:opacity-100">
        <SessionActions session={session} />
      </div>
    </SidebarMenuItem>
  )
}

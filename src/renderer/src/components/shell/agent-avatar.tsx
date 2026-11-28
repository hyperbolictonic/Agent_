import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import type { Bot } from '../../../../shared/types'

/** Circular agent identity: colour plus initial. */
export function AgentAvatar({
  bot,
  size = 'sm'
}: {
  bot: Bot
  size?: 'sm' | 'default' | 'lg'
}): React.JSX.Element {
  return (
    <Avatar size={size} title={bot.name}>
      <AvatarFallback className="font-semibold text-white" style={{ backgroundColor: bot.color }}>
        {bot.name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  )
}

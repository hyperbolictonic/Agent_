import { FolderIcon } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import type { Bot } from '../../../../shared/types'
import { AgentAvatar } from './agent-avatar'

/** Agent identity for a session; a grid when a chat has several agents. */
export function SessionAgentIcons({
  botIDs,
  bots
}: {
  botIDs: string[]
  bots: Bot[]
}): React.JSX.Element {
  const agents = botIDs
    .map((id) => bots.find((bot) => bot.id === id))
    .filter((bot): bot is Bot => Boolean(bot))

  if (agents.length <= 1) {
    return agents[0] ? (
      <AgentAvatar bot={agents[0]} />
    ) : (
      <Avatar size="sm">
        <AvatarFallback>
          <FolderIcon />
        </AvatarFallback>
      </Avatar>
    )
  }

  return (
    <div
      className="grid size-6 shrink-0 grid-cols-2 gap-px"
      title={agents.map((bot) => bot.name).join(', ')}
    >
      <span className="flex items-center justify-center rounded-full bg-muted">
        <FolderIcon className="size-2 text-muted-foreground" />
      </span>
      {agents.slice(0, 3).map((bot) => (
        <span key={bot.id} className="rounded-full" style={{ backgroundColor: bot.color }} />
      ))}
    </div>
  )
}

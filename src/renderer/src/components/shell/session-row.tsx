import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { SessionActions } from './session-actions'
import { SessionAgentIcons } from './session-agent-icons'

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
  return (
    <SidebarMenuItem className="group/session flex items-center gap-1">
      <SidebarMenuButton
        className="min-w-0 flex-1"
        isActive={active}
        onClick={onSelect}
        tooltip={session.title}
      >
        <SessionAgentIcons botIDs={[session.botID]} bots={bots} />
        <span className="truncate">{session.title}</span>
      </SidebarMenuButton>
      <div className="opacity-0 transition-opacity group-focus-within/session:opacity-100 group-hover/session:opacity-100">
        <SessionActions session={session} />
      </div>
    </SidebarMenuItem>
  )
}

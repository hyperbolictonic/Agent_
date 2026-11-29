import { UsersIcon, UsersRoundIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
  useSidebar
} from '@/components/ui/sidebar'
import { agentIconFor } from '@/lib/agent-icons'
import { Grow } from '@/components/common'
import { useEnabledViews } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'
import { AgentAvatar } from './agent-avatar'

/** Host the agent header and the active panel view. */
export function AppSidebar(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const stored = useAppStore((state) => state.sidebarView)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const status = useAppStore((state) => state.status)
  const bot = bots.find((item) => item.id === activeBotID)
  const { state } = useSidebar()
  const views = useEnabledViews()
  const active = views.find((view) => view.id === stored) ?? views[0] ?? null
  const View = active?.component
  const managingTeams = stored === 'teams' && !settingsOpen
  const managingAgents = stored === 'agents' && !settingsOpen
  const managing = managingTeams || managingAgents
  const ManageIcon = managingTeams ? UsersRoundIcon : UsersIcon
  const manageTitle = managingTeams ? label('module.teams.name') : label('module.agents.name')
  const manageHint = managingTeams ? label('teams.manageHint') : label('agents.manageHint')

  // The vendored sidebar pins itself to the viewport edge; shift it past the
  // view nav, and fully off-screen when the panel is closed.
  const left = state === 'collapsed' ? 'calc(var(--sidebar-width) * -1)' : 'var(--nav-width)'

  return (
    <Sidebar collapsible="offcanvas" className="border-r border-border/60" style={{ left }}>
      <SidebarHeader>
        {managing ? (
          <div className="flex min-w-0 items-center gap-2 px-2 py-1">
            <ManageIcon className="size-4 shrink-0 text-muted-foreground" />
            <div className="flex-1 basis-0 min-w-0">
              <div className="truncate text-sm font-medium">{manageTitle}</div>
              <div className="truncate text-[11px] text-muted-foreground">{manageHint}</div>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-2 px-2 py-1">
            {bot ? (
              <AgentAvatar
                name={bot.name}
                color={bot.color}
                src={agentIconFor(bot.avatar)}
                background={bot.avatarBackground}
              />
            ) : (
              <AgentAvatar name={label('app.assistant')} color="#f97316" />
            )}
            <Grow as="div">
              <div className="truncate text-sm font-medium">
                {bot?.name ?? label('app.assistant')}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">{status.status}</div>
            </Grow>
          </div>
        )}
      </SidebarHeader>

      <SidebarContent>
        {View ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <View />
          </div>
        ) : null}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

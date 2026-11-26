import { Sidebar, SidebarContent, SidebarHeader, SidebarRail } from '@/components/ui/sidebar'
import { ActivityList } from '@/components/activity'
import { ExplorerView } from '@/components/explorer'
import { useAppStore } from '@/stores/app-store'
import { SessionsView } from './sessions-view'
import { SidebarViewSwitcher } from './sidebar-view-switcher'

/** Host the agent header and the sessions, explorer, or activity view. */
export function AppSidebar(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const view = useAppStore((state) => state.sidebarView)
  const status = useAppStore((state) => state.status)
  const bot = bots.find((item) => item.id === activeBotID)

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-border/60"
      // The vendored sidebar pins itself to the viewport edge; shift it past
      // the agent rail so the two columns do not overlap.
      style={{ left: 'var(--agent-rail-width)' }}
    >
      <SidebarHeader>
        <div className="flex min-w-0 items-center gap-2 px-2 py-1 group-data-[collapsible=icon]:px-0">
          <div
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white"
            style={{ backgroundColor: bot?.color ?? '#f97316' }}
          >
            {(bot?.name ?? 'A').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-sm font-medium">{bot?.name ?? 'Assistant'}</div>
            <div className="truncate text-[11px] text-muted-foreground">{status.status}</div>
          </div>
        </div>
        <SidebarViewSwitcher />
      </SidebarHeader>

      <SidebarContent>
        {view === 'sessions' ? <SessionsView /> : null}
        {view === 'explorer' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <ExplorerView botID={activeBotID} />
          </div>
        ) : null}
        {view === 'activity' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <ActivityList />
          </div>
        ) : null}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

import { label } from '../../../../shared/labels'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
  useSidebar
} from '@/components/ui/sidebar'
import { useEnabledViews } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'

/** Host the agent header and the active panel view. */
export function AppSidebar(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const stored = useAppStore((state) => state.sidebarView)
  const status = useAppStore((state) => state.status)
  const bot = bots.find((item) => item.id === activeBotID)
  const { state } = useSidebar()
  const views = useEnabledViews()
  const active = views.find((view) => view.id === stored) ?? views[0] ?? null
  const View = active?.component

  // The vendored sidebar pins itself to the viewport edge; shift it past the
  // view nav, and fully off-screen when the panel is closed.
  const left = state === 'collapsed' ? 'calc(var(--sidebar-width) * -1)' : 'var(--nav-width)'

  return (
    <Sidebar collapsible="offcanvas" className="border-r border-border/60" style={{ left }}>
      <SidebarHeader>
        <div className="flex min-w-0 items-center gap-2 px-2 py-1">
          <div
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white"
            style={{ backgroundColor: bot?.color ?? '#f97316' }}
          >
            {(bot?.name ?? label('app.assistant')).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">
              {bot?.name ?? label('app.assistant')}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">{status.status}</div>
          </div>
        </div>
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

import { label } from '../../../../shared/labels'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
  useSidebar
} from '@/components/ui/sidebar'
import { Grow, Title } from '@/components/common'
import { useEnabledViews } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'
import { SidebarResizeHandle } from './sidebar-resize-handle'

/** Host the active view heading and its panel. */
export function AppSidebar(): React.JSX.Element {
  const stored = useAppStore((state) => state.sidebarView)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const { state } = useSidebar()
  const views = useEnabledViews()
  const active = views.find((view) => view.id === stored) ?? views[0] ?? null
  const View = active?.component
  const Icon = active?.module.icon
  const managing = stored === 'agents' && !settingsOpen

  // The vendored sidebar pins itself to the viewport edge; shift it past the
  // view nav, and fully off-screen when the panel is closed.
  const left = state === 'collapsed' ? 'calc(var(--sidebar-width) * -1)' : 'var(--nav-width)'

  return (
    <Sidebar
      id="app-sidebar"
      collapsible="offcanvas"
      className="border-r border-border/60"
      style={{ left }}
    >
      <SidebarHeader>
        <div className="flex min-w-0 items-center gap-2 px-2 py-1">
          {Icon ? <Icon className="size-4 shrink-0 text-muted-foreground" /> : null}
          <Grow as="div">
            <Title truncate>{active ? label(active.module.nameKey) : label('app.name')}</Title>
            {managing ? (
              <div className="truncate text-[11px] text-muted-foreground">
                {label('agents.manageHint')}
              </div>
            ) : null}
          </Grow>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {View ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <View />
          </div>
        ) : null}
      </SidebarContent>
      {state === 'collapsed' ? <SidebarRail /> : null}
      {state === 'expanded' ? <SidebarResizeHandle /> : null}
    </Sidebar>
  )
}

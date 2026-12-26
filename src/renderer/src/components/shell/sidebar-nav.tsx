import { cn } from 'cn'
import { SettingsIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEnabledViews } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'
import { useLayoutStore } from '@/stores/layout-store'

function statusColor(status: string): string {
  if (status === 'connected') return 'bg-emerald-400'
  if (status === 'starting') return 'bg-amber-400'
  return 'bg-red-400'
}

function NavButton({
  labelText,
  active,
  onClick,
  children
}: {
  labelText: string
  active: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="relative flex w-full justify-center">
      <span
        aria-hidden
        className={cn(
          'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-foreground transition-opacity',
          active ? 'opacity-100' : 'opacity-0'
        )}
      />
      <Tooltip>
        <TooltipTrigger
          aria-label={labelText}
          aria-pressed={active}
          onClick={onClick}
          className={cn(
            'flex size-10 items-center justify-center rounded-lg transition-colors',
            active
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
          )}
        >
          {children}
        </TooltipTrigger>
        <TooltipContent side="right">{labelText}</TooltipContent>
      </Tooltip>
    </div>
  )
}

/** Far-left view nav for the sessions panel, VS Code style. */
export function SidebarNav(): React.JSX.Element {
  const views = useEnabledViews()
  const stored = useAppStore((state) => state.sidebarView)
  const setView = useAppStore((state) => state.setSidebarView)
  const setSidebarOpen = useLayoutStore((state) => state.setSidebarOpen)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const status = useAppStore((state) => state.status)
  const activeID = settingsOpen
    ? ''
    : (views.find((view) => view.id === stored)?.id ?? views[0]?.id ?? '')

  return (
    <nav
      aria-label={label('nav.views')}
      className="relative z-20 flex h-svh w-(--nav-width) shrink-0 flex-col items-center gap-1 border-r border-border/60 bg-background py-2"
    >
      <div className="mb-1 flex w-full justify-center" title={label('app.name')}>
        <img src="brand/app-icon.png" alt={label('app.name')} className="size-8 rounded-[10px]" />
      </div>
      {views.map((view) => {
        const Icon = view.module.icon
        return (
          <NavButton
            key={view.id}
            labelText={label(view.module.nameKey)}
            active={view.id === activeID}
            onClick={() => {
              setView(view.id)
              setSidebarOpen(true)
            }}
          >
            <Icon className="size-5" />
          </NavButton>
        )
      })}

      <div className="mt-auto flex flex-col items-center gap-2 pb-1">
        <NavButton
          labelText={label('settings.title')}
          active={settingsOpen}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <SettingsIcon className="size-5" />
        </NavButton>
        <span
          title={status.status}
          aria-label={`OpenCode ${status.status}`}
          className={cn('size-2 rounded-full', statusColor(status.status))}
        />
      </div>
    </nav>
  )
}

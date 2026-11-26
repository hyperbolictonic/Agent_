import { label } from '../../../../shared/labels'
import { cn } from 'cn'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEnabledViews } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'

function statusColor(status: string): string {
  if (status === 'connected') return 'bg-emerald-400'
  if (status === 'starting') return 'bg-amber-400'
  return 'bg-red-400'
}

/** Far-left view nav for the sessions panel, VS Code style. */
export function SidebarNav(): React.JSX.Element {
  const views = useEnabledViews()
  const stored = useAppStore((state) => state.sidebarView)
  const setView = useAppStore((state) => state.setSidebarView)
  const status = useAppStore((state) => state.status)
  const activeID = views.find((view) => view.id === stored)?.id ?? views[0]?.id ?? ''

  return (
    <nav
      aria-label={label('nav.views')}
      className="relative z-20 flex h-svh w-(--nav-width) shrink-0 flex-col items-center gap-1 border-r border-border/60 bg-background py-2"
    >
      {views.map((view) => {
        const Icon = view.module.icon
        const name = label(view.module.nameKey)
        const active = view.id === activeID
        return (
          <div key={view.id} className="relative flex w-full justify-center">
            <span
              aria-hidden
              className={cn(
                'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-foreground transition-opacity',
                active ? 'opacity-100' : 'opacity-0'
              )}
            />
            <Tooltip>
              <TooltipTrigger
                aria-label={name}
                aria-pressed={active}
                onClick={() => setView(view.id)}
                className={cn(
                  'flex size-10 items-center justify-center rounded-lg transition-colors',
                  active
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                )}
              >
                <Icon className="size-5" />
              </TooltipTrigger>
              <TooltipContent side="right">{name}</TooltipContent>
            </Tooltip>
          </div>
        )
      })}

      <div className="mt-auto flex flex-col items-center pb-1">
        <span
          title={status.status}
          aria-label={`OpenCode ${status.status}`}
          className={cn('size-2 rounded-full', statusColor(status.status))}
        />
      </div>
    </nav>
  )
}

import { cn } from 'cn'
import { ActivityIcon, FolderTreeIcon, MessageSquareIcon, UsersIcon } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAppStore, type SidebarView } from '@/stores/app-store'

const VIEWS: Array<{ id: SidebarView; label: string; icon: typeof MessageSquareIcon }> = [
  { id: 'sessions', label: 'Sessions', icon: MessageSquareIcon },
  { id: 'explorer', label: 'Explorer', icon: FolderTreeIcon },
  { id: 'activity', label: 'Activity', icon: ActivityIcon },
  { id: 'agents', label: 'Agents', icon: UsersIcon }
]

function statusColor(status: string): string {
  if (status === 'connected') return 'bg-emerald-400'
  if (status === 'starting') return 'bg-amber-400'
  return 'bg-red-400'
}

/** Far-left view nav for the sessions panel, VS Code style. */
export function SidebarNav(): React.JSX.Element {
  const view = useAppStore((state) => state.sidebarView)
  const setView = useAppStore((state) => state.setSidebarView)
  const status = useAppStore((state) => state.status)

  return (
    <nav
      aria-label="Panel views"
      className="relative z-20 flex h-svh w-(--nav-width) shrink-0 flex-col items-center gap-1 border-r border-border/60 bg-background py-2"
    >
      {VIEWS.map(({ id, label, icon: Icon }) => {
        const active = view === id
        return (
          <div key={id} className="relative flex w-full justify-center">
            <span
              aria-hidden
              className={cn(
                'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-foreground transition-opacity',
                active ? 'opacity-100' : 'opacity-0'
              )}
            />
            <Tooltip>
              <TooltipTrigger
                aria-label={label}
                aria-pressed={active}
                onClick={() => setView(id)}
                className={cn(
                  'flex size-10 items-center justify-center rounded-lg transition-colors',
                  active
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                )}
              >
                <Icon className="size-5" />
              </TooltipTrigger>
              <TooltipContent side="right">{label}</TooltipContent>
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

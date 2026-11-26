import { cn } from 'cn'
import { ActivityIcon, FolderTreeIcon, MessageSquareIcon } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAppStore, type SidebarView } from '@/stores/app-store'

const VIEWS: Array<{ id: SidebarView; label: string; icon: typeof MessageSquareIcon }> = [
  { id: 'sessions', label: 'Sessions', icon: MessageSquareIcon },
  { id: 'explorer', label: 'Explorer', icon: FolderTreeIcon },
  { id: 'activity', label: 'Activity', icon: ActivityIcon }
]

/** Switch the navigation sidebar between sessions, explorer, and activity. */
export function SidebarViewSwitcher(): React.JSX.Element {
  const view = useAppStore((state) => state.sidebarView)
  const setView = useAppStore((state) => state.setSidebarView)

  return (
    <div className="flex items-center gap-1 border-b border-border/60 px-2 py-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:border-b-0 group-data-[collapsible=icon]:px-1">
      {VIEWS.map(({ id, label, icon: Icon }) => (
        <Tooltip key={id}>
          <TooltipTrigger
            aria-label={label}
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={cn(
              'flex h-7 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md text-xs transition-colors group-data-[collapsible=icon]:size-7 group-data-[collapsible=icon]:flex-none',
              view === id
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
            )}
          >
            <Icon className="size-3.5 shrink-0" />
            <span className="truncate group-data-[collapsible=icon]:hidden">{label}</span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

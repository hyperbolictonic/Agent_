import { CircleStopIcon, FolderIcon, Settings2Icon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { ConnectionBadge } from './connection-badge'

/** The session name, run controls, and the settings toggle for this column. */
export function TopBar({
  configOpen,
  onToggleConfig
}: {
  configOpen: boolean
  onToggleConfig: () => void
}): React.JSX.Element {
  const sessions = useAppStore((state) => state.sessions)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const interrupt = useAppStore((state) => state.interrupt)
  const running = useAppStore((state) =>
    state.activeSessionID ? state.run[state.activeSessionID] === 'running' : false
  )
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const project = useProjectStore((state) =>
    state.projects.find((item) => item.id === chat?.projectID)
  )

  const session = sessions.find((item) => item.id === activeSessionID)

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border/60 px-3">
      <div className="flex min-w-0 items-center gap-2 text-sm">
        {project ? (
          <>
            <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="max-w-40 truncate text-muted-foreground">{project.name}</span>
            <span className="text-muted-foreground">/</span>
          </>
        ) : null}
        <span className="truncate font-medium">{session?.title ?? label('chat.noSession')}</span>
      </div>

      <div className="ms-auto flex items-center gap-2">
        <ConnectionBadge />
        {running ? (
          <Button variant="outline" size="sm" onClick={() => void interrupt()}>
            <CircleStopIcon />
            Stop
          </Button>
        ) : null}
        {session ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={label('chat.settings')}
                  aria-expanded={configOpen}
                  aria-controls="session-config"
                  onClick={onToggleConfig}
                >
                  <Settings2Icon />
                </Button>
              }
            />
            <TooltipContent side="left" sideOffset={8}>
              {label('chat.settings')}
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>
    </header>
  )
}

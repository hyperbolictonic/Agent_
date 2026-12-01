import { CircleStopIcon, FolderIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { AgentPicker } from './agent-picker'
import { ConnectionBadge } from './connection-badge'
import { ModelPicker } from './model-picker'

/** Show the active project and session with the run controls. */
export function TopBar(): React.JSX.Element {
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
      <SidebarTrigger />
      <Separator orientation="vertical" className="h-5" />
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
        <AgentPicker />
        <ModelPicker />
        {running ? (
          <Button variant="outline" size="sm" onClick={() => void interrupt()}>
            <CircleStopIcon />
            Stop
          </Button>
        ) : null}
      </div>
    </header>
  )
}

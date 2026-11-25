import { CircleStopIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { AgentPicker } from './agent-picker'
import { ConnectionBadge } from './connection-badge'
import { ModelPicker } from './model-picker'

/** Show the active bot and session with the run controls. */
export function TopBar(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const sessions = useAppStore((state) => state.sessions)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const interrupt = useAppStore((state) => state.interrupt)
  const running = useAppStore((state) =>
    state.activeSessionID ? state.run[state.activeSessionID] === 'running' : false
  )

  const bot = bots.find((item) => item.id === activeBotID)
  const session = sessions.find((item) => item.id === activeSessionID)

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border/60 px-3">
      <SidebarTrigger />
      <Separator orientation="vertical" className="h-5" />
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="truncate font-medium">{bot?.name ?? 'Assistant'}</span>
        {session ? (
          <>
            <span className="text-muted-foreground">/</span>
            <span className="truncate text-muted-foreground">{session.title}</span>
          </>
        ) : null}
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

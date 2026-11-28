import { cn } from 'cn'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useAppStore } from '@/stores/app-store'
import { AgentAvatar } from './agent-avatar'

/** Pick the agent for a new session. */
export function NewSessionDialog(): React.JSX.Element {
  const open = useAppStore((state) => state.newSessionOpen)
  const setOpen = useAppStore((state) => state.setNewSessionOpen)
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const createSession = useAppStore((state) => state.createSession)
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const selected = bots.some((bot) => bot.id === selectedID)
    ? selectedID
    : (activeBotID ?? bots[0]?.id ?? null)

  const start = async (): Promise<void> => {
    if (!selected || starting) return
    setStarting(true)
    try {
      await createSession(selected)
    } finally {
      setStarting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSelectedID(null)
        setOpen(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{label('sessions.new')}</DialogTitle>
          <DialogDescription>{label('sessions.new.description')}</DialogDescription>
        </DialogHeader>
        <div
          role="group"
          aria-label={label('sessions.new.agent')}
          className="flex max-h-72 flex-col gap-1 overflow-y-auto"
        >
          {bots.map((bot) => (
            <button
              key={bot.id}
              type="button"
              aria-pressed={bot.id === selected}
              onClick={() => setSelectedID(bot.id)}
              className={cn(
                'flex items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors',
                bot.id === selected
                  ? 'border-foreground/40 bg-muted'
                  : 'border-border hover:bg-muted/40'
              )}
            >
              <AgentAvatar bot={bot} />
              <span className="truncate text-sm font-medium">{bot.name}</span>
            </button>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {label('common.cancel')}
          </Button>
          <Button onClick={() => void start()} disabled={!selected || starting}>
            {label('sessions.new.start')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

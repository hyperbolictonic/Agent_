import { CheckIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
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
import type { Bot } from '../../../../shared/types'
import { AgentAvatar } from './agent-avatar'

interface AgentPickerState {
  selected: string | null
  starting: boolean
  listRef: React.RefObject<HTMLDivElement | null>
  start: (botID?: string | null) => Promise<void>
  move: (delta: number) => void
  setSelectedID: React.Dispatch<React.SetStateAction<string | null>>
}

function useAgentPicker(open: boolean, bots: Bot[], activeBotID: string | null): AgentPickerState {
  const createSession = useAppStore((state) => state.createSession)
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const selected = bots.some((bot) => bot.id === selectedID)
    ? selectedID
    : (activeBotID ?? bots[0]?.id ?? null)

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')
        ?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  const start = async (botID: string | null = selected): Promise<void> => {
    if (!botID || starting) return
    setStarting(true)
    try {
      await createSession(botID)
    } finally {
      setStarting(false)
    }
  }

  const selectAt = (index: number): void => {
    const bot = bots[index]
    if (!bot) return
    setSelectedID(bot.id)
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[index]?.focus()
  }

  const move = (delta: number): void => {
    if (bots.length === 0) return
    const index = bots.findIndex((bot) => bot.id === selected)
    selectAt((index + delta + bots.length) % bots.length)
  }

  return { selected, starting, listRef, start, move, setSelectedID }
}

function AgentChoice({
  bot,
  selected,
  onSelect,
  onStart
}: {
  bot: Bot
  selected: boolean
  onSelect: () => void
  onStart: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onDoubleClick={onStart}
      className={cn(
        'flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        selected ? 'border-ring bg-muted ring-1 ring-ring/25' : 'border-border hover:bg-muted/40'
      )}
    >
      <AgentAvatar name={bot.name} color={bot.color} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{bot.name}</span>
      {selected ? <CheckIcon className="size-4 shrink-0" /> : null}
    </button>
  )
}

function AgentChoices({
  bots,
  selected,
  listRef,
  onSelect,
  onStart,
  onSubmit,
  onMove
}: {
  bots: Bot[]
  selected: string | null
  listRef: React.RefObject<HTMLDivElement | null>
  onSelect: (botID: string) => void
  onStart: (botID: string) => void
  onSubmit: () => void
  onMove: (delta: number) => void
}): React.JSX.Element {
  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-label={label('sessions.new.agent')}
      className="flex max-h-72 flex-col gap-1 overflow-y-auto"
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          onSubmit()
          return
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault()
          onMove(1)
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault()
          onMove(-1)
        }
      }}
    >
      {bots.map((bot) => (
        <AgentChoice
          key={bot.id}
          bot={bot}
          selected={bot.id === selected}
          onSelect={() => onSelect(bot.id)}
          onStart={() => onStart(bot.id)}
        />
      ))}
    </div>
  )
}

/** Pick the app agent for a new session. */
export function NewSessionDialog(): React.JSX.Element {
  const open = useAppStore((state) => state.newSessionOpen)
  const setOpen = useAppStore((state) => state.setNewSessionOpen)
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const { selected, starting, listRef, start, move, setSelectedID } = useAgentPicker(
    open,
    bots,
    activeBotID
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSelectedID(null)
        setOpen(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void start()
          }}
        >
          <DialogHeader>
            <DialogTitle>{label('sessions.new')}</DialogTitle>
            <DialogDescription>{label('sessions.new.description')}</DialogDescription>
          </DialogHeader>
          <AgentChoices
            bots={bots}
            selected={selected}
            listRef={listRef}
            onSelect={setSelectedID}
            onStart={(botID) => void start(botID)}
            onSubmit={() => void start()}
            onMove={move}
          />
          {bots.length === 0 ? (
            <p className="p-2 text-xs text-muted-foreground">{label('sessions.new.noAgents')}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>
              {label('common.cancel')}
            </Button>
            <Button type="submit" disabled={!selected || starting}>
              {label('sessions.new.start')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

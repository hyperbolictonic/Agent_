import { cn } from 'cn'
import { PlusIcon, SettingsIcon } from 'lucide-react'
import { useState } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAppStore } from '@/stores/app-store'
import type { Bot } from '../../../../shared/types'
import { CreateAgentDialog } from './create-agent-dialog'

function AgentRailItem({
  bot,
  active,
  onSelect
}: {
  bot: Bot
  active: boolean
  onSelect: () => void
}): React.JSX.Element {
  return (
    <div className="group relative flex size-11 items-center justify-center">
      <span
        className={cn(
          'absolute -left-3 h-5 w-1 rounded-r-full bg-foreground transition-all',
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-50'
        )}
      />
      <Tooltip>
        <TooltipTrigger
          aria-label={bot.name}
          onClick={onSelect}
          className={cn(
            'flex size-11 items-center justify-center rounded-2xl text-sm font-semibold text-white transition-all',
            active ? 'ring-2 ring-foreground/30' : 'hover:rounded-xl'
          )}
          style={{ backgroundColor: bot.color }}
        >
          {bot.name.slice(0, 1).toUpperCase()}
        </TooltipTrigger>
        <TooltipContent side="right">{bot.name}</TooltipContent>
      </Tooltip>
    </div>
  )
}

function RailAction({
  label,
  onClick,
  children,
  className
}: {
  label: string
  onClick?: () => void
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        onClick={onClick}
        className={cn(
          'flex size-11 items-center justify-center rounded-2xl border border-dashed border-border text-muted-foreground transition-all hover:rounded-xl hover:border-foreground/40 hover:text-foreground',
          className
        )}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

/** Narrow far-left rail for switching agents, Discord-style. */
export function AgentRail(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const selectBot = useAppStore((state) => state.selectBot)
  const status = useAppStore((state) => state.status)
  const [creating, setCreating] = useState(false)

  return (
    <nav
      aria-label="Agents"
      className="flex h-svh w-(--agent-rail-width) shrink-0 flex-col items-center gap-2 border-r border-border/60 bg-background py-3"
    >
      <div className="flex flex-col items-center gap-2">
        {bots.map((bot) => (
          <AgentRailItem
            key={bot.id}
            bot={bot}
            active={bot.id === activeBotID}
            onSelect={() => void selectBot(bot.id)}
          />
        ))}
        <RailAction label="New agent" onClick={() => setCreating(true)}>
          <PlusIcon className="size-4" />
        </RailAction>
      </div>

      <div className="mt-auto flex flex-col items-center gap-2">
        <span
          title={status.status}
          className={cn(
            'size-2 rounded-full',
            status.status === 'connected'
              ? 'bg-emerald-400'
              : status.status === 'starting'
                ? 'bg-amber-400'
                : 'bg-red-400'
          )}
        />
        <RailAction
          label="Settings"
          className="size-9 border-0 hover:bg-muted hover:text-foreground"
        >
          <SettingsIcon className="size-4" />
        </RailAction>
      </div>

      <CreateAgentDialog open={creating} onOpenChange={setCreating} />
    </nav>
  )
}

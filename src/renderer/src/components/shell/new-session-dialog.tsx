import { CheckIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { FieldLabel, Grow, Title } from '@/components/common'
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
import type { AgentOption, Bot } from '../../../../shared/types'
import { agentIconFor } from '@/lib/agent-icons'
import { AgentAvatar, OPEN_CODE_COLOR } from './agent-avatar'
import { SessionInvites } from './session-invites'
import { useNewConversation } from './use-new-conversation'

interface Choice {
  id: string
  name: string
  color: string
  src?: string
  background?: string | null
  badge?: string
}

function buildChoices(
  bots: Bot[],
  agents: AgentOption[]
): { appChoices: Choice[]; agentChoices: Choice[] } {
  return {
    appChoices: bots.map((bot) => ({
      id: bot.id,
      name: bot.name,
      color: bot.color,
      src: agentIconFor(bot.avatar),
      background: bot.avatarBackground
    })),
    agentChoices: agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      color: OPEN_CODE_COLOR,
      badge: 'OC'
    }))
  }
}

interface AgentPickerState {
  selected: string | null
  starting: boolean
  start: (
    botID?: string | null,
    agent?: string | null,
    options?: { spendMode?: 'free' | 'paid' }
  ) => Promise<void>
  setSelectedID: React.Dispatch<React.SetStateAction<string | null>>
}

function useAgentPicker(bots: Bot[], activeBotID: string | null): AgentPickerState {
  const createSession = useAppStore((state) => state.createSession)
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const selected = bots.some((bot) => bot.id === selectedID)
    ? selectedID
    : (activeBotID ?? bots[0]?.id ?? null)

  const start = async (
    botID: string | null = selected,
    agent: string | null = null,
    options?: { spendMode?: 'free' | 'paid' }
  ): Promise<void> => {
    if (!botID || starting) return
    setStarting(true)
    try {
      await createSession(botID, agent ?? undefined, options)
    } finally {
      setStarting(false)
    }
  }

  return { selected, starting, start, setSelectedID }
}

function AgentChoice({
  choice,
  selected,
  onSelect,
  onStart
}: {
  choice: Choice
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
      <AgentAvatar
        name={choice.name}
        color={choice.color}
        src={choice.src}
        background={choice.background}
        badge={choice.badge}
      />
      <Grow>
        <Title truncate>{choice.name}</Title>
      </Grow>
      {selected ? <CheckIcon className="size-4 shrink-0" /> : null}
    </button>
  )
}

function AgentChoices({
  choices,
  selected,
  labelText,
  autoFocus,
  onSelect,
  onStart,
  onSubmit
}: {
  choices: Choice[]
  selected: string | null
  labelText: string
  autoFocus?: boolean
  onSelect: (id: string) => void
  onStart: (id: string) => void
  onSubmit: () => void
}): React.JSX.Element {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!autoFocus) return
    const frame = requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')
        ?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [autoFocus])

  const move = (delta: number): void => {
    if (choices.length === 0) return
    const index = choices.findIndex((choice) => choice.id === selected)
    const next = (index + delta + choices.length) % choices.length
    onSelect(choices[next].id)
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
  }

  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-label={labelText}
      className="flex max-h-72 flex-col gap-1 overflow-y-auto"
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          onSubmit()
          return
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault()
          move(1)
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault()
          move(-1)
        }
      }}
    >
      {choices.map((choice) => (
        <AgentChoice
          key={choice.id}
          choice={choice}
          selected={choice.id === selected}
          onSelect={() => onSelect(choice.id)}
          onStart={() => onStart(choice.id)}
        />
      ))}
    </div>
  )
}

function AgentPickerBody({
  appChoices,
  agentChoices,
  selected,
  selectedAgent,
  withAgent,
  onSelectApp,
  onSelectAgent,
  onStartApp,
  onStartAgent,
  onSubmit
}: {
  appChoices: Choice[]
  agentChoices: Choice[]
  selected: string | null
  selectedAgent: string | null
  withAgent: boolean
  onSelectApp: (botID: string) => void
  onSelectAgent: (agentID: string) => void
  onStartApp: (botID: string) => void
  onStartAgent: (agentID: string) => void
  onSubmit: () => void
}): React.JSX.Element {
  return (
    <div className={withAgent ? 'grid gap-4 sm:grid-cols-2' : 'flex flex-col gap-4'}>
      <section className="flex min-w-0 flex-col gap-2">
        <FieldLabel as="h3">{label('sessions.new.appAgent')}</FieldLabel>
        <AgentChoices
          choices={appChoices}
          selected={selected}
          labelText={label('sessions.new.appAgent')}
          autoFocus
          onSelect={onSelectApp}
          onStart={onStartApp}
          onSubmit={onSubmit}
        />
      </section>
      {withAgent ? (
        <section className="flex min-w-0 flex-col gap-2">
          <FieldLabel as="h3">{label('sessions.new.openCodeAgent')}</FieldLabel>
          <AgentChoices
            choices={agentChoices}
            selected={selectedAgent}
            labelText={label('sessions.new.openCodeAgent')}
            onSelect={onSelectAgent}
            onStart={onStartAgent}
            onSubmit={onSubmit}
          />
        </section>
      ) : null}
    </div>
  )
}

/** Pick who is in a new conversation; inviting extras turns it into a chat.  * @surface conversation.start - Pick agents and open a conversation; inviting extras makes it a chat workspace.
 */
export function NewSessionDialog(): React.JSX.Element {
  const open = useAppStore((state) => state.newSessionOpen)
  const setOpen = useAppStore((state) => state.setNewSessionOpen)
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const { selected, starting, start, setSelectedID } = useAgentPicker(bots, activeBotID)
  const [agentID, setAgentID] = useState<string | null>(null)
  const selectedAgent = agents.some((agent) => agent.id === agentID)
    ? agentID
    : (agents[0]?.id ?? null)
  const withAgent = showOpenCodeAgents && agents.length > 0
  const primary = withAgent ? selectedAgent : null
  const { appChoices, agentChoices } = buildChoices(bots, agents)
  const conversation = useNewConversation({ selected, primaryAgent: primary, start })

  const close = (next: boolean): void => {
    if (!next) {
      setSelectedID(null)
      setAgentID(null)
      conversation.reset()
    }
    setOpen(next)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void conversation.submit()
          }}
        >
          <DialogHeader>
            <DialogTitle>{label('sessions.new')}</DialogTitle>
            <DialogDescription>{label('sessions.new.description')}</DialogDescription>
          </DialogHeader>
          <AgentPickerBody
            appChoices={appChoices}
            agentChoices={agentChoices}
            selected={selected}
            selectedAgent={selectedAgent}
            withAgent={withAgent}
            onSelectApp={setSelectedID}
            onSelectAgent={setAgentID}
            onStartApp={(botID) => void start(botID, primary)}
            onStartAgent={(agentID) => void start(selected, agentID)}
            onSubmit={() => void conversation.submit()}
          />
          <SessionInvites
            invites={conversation.invites}
            invited={conversation.invited}
            paid={conversation.paid}
            hostPaid={conversation.hostPaid}
            onToggle={conversation.toggleInvite}
            onTogglePaid={conversation.togglePaid}
            onHostPaid={conversation.setHostPaid}
          />
          {bots.length === 0 ? (
            <p className="p-2 text-xs text-muted-foreground">{label('sessions.new.noAgents')}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => close(false)}>
              {label('common.cancel')}
            </Button>
            <Button type="submit" disabled={!selected || starting || conversation.busy}>
              {label('sessions.new.start')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Chat } from '../../../../shared/chat-types'
import type { ModelRef } from '../../../../shared/types'
import { MetaText } from '@/components/common'
import { AgentPicker } from '@/components/shell/agent-picker'
import { chatCandidates } from '@/components/shell/chat-candidates'
import { ParticipantRow } from '@/components/shell/chat-participant-picker'
import { ModelControl } from '@/components/shell/model-control'
import { TeamCreateDialog } from '@/components/teams/team-create-dialog'
import { Button } from '@/components/ui/button'
import { useActiveSession } from '@/hooks/use-active-session'
import { useMountedAfter } from '@/hooks/use-mounted-after'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { AddParticipantMenu, ChatParticipants } from './chat-participants'

/** How long the panel takes to reach full height, in ms. */
const DURATION = 200
const MIN_HEIGHT = 180
const MAX_HEIGHT = 360
const ROW_HEIGHT = 72

/** The height a session needs: header, its participant rows, and the footer. */
function panelHeight(count: number): number {
  return Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, 108 + count * ROW_HEIGHT))
}

function SaveTeamDialog({
  chat,
  open,
  onOpenChange
}: {
  chat: Chat
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  return (
    <TeamCreateDialog
      key={chat.id}
      open={open}
      onOpenChange={onOpenChange}
      seed={{
        name: chat.name.startsWith('Chat with ') ? chat.name.slice('Chat with '.length) : chat.name,
        brief: chat.brief,
        members: chat.participants.map((participant) => ({
          kind: participant.kind,
          id: participant.id,
          name: participant.name
        }))
      }}
      onCreated={() => onOpenChange(false)}
    />
  )
}

/** The agent a single-agent session runs on, shown as its one participant. */
function SessionHostCard(): React.JSX.Element | null {
  const session = useActiveSession()
  const bots = useAppStore((state) => state.bots)
  const setModel = useAppStore((state) => state.setModel)
  const bot = bots.find((item) => item.id === session?.botID)
  if (!bot) return null
  const candidate = chatCandidates([bot], [], false)[0]

  return (
    <ParticipantRow
      candidate={candidate}
      size="default"
      controls={
        <ModelControl value={session?.model} onChange={(model: ModelRef) => void setModel(model)} />
      }
    >
      <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
        {label('chat.host')}
      </span>
    </ParticipantRow>
  )
}

/** Turn a one-agent session into one with a roster, on first add. */
function PromoteParticipant({
  busy,
  onBusy
}: {
  busy: boolean
  onBusy: (busy: boolean) => void
}): React.JSX.Element | null {
  const session = useActiveSession()
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const convert = useChatStore((state) => state.convert)
  if (!session) return null
  const available = chatCandidates(bots, agents, showOpenCodeAgents).filter(
    (candidate) => !(candidate.kind === 'agent' && candidate.id === session.botID)
  )

  return (
    <AddParticipantMenu
      available={available}
      disabled={busy}
      onAdd={async (candidate) => {
        onBusy(true)
        try {
          const chat = await convert({
            sessionID: session.id,
            botID: session.botID,
            title: session.title,
            participant: { kind: candidate.kind, id: candidate.id, name: candidate.name }
          })
          if (chat) void useAppStore.getState().refreshSessions()
        } finally {
          onBusy(false)
        }
      }}
    />
  )
}

/** The panel header: participant count, the session agent, and team actions. */
function PanelHeader({
  count,
  action
}: {
  count: number
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <MetaText>{label('chat.participants')}</MetaText>
      <span className="rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground">
        {count}
      </span>
      <div className="ms-auto flex items-center gap-2">
        <MetaText>{label('chat.agent')}</MetaText>
        <AgentPicker />
        {action}
      </div>
    </div>
  )
}

/** The controls inside the panel; only rendered once it is fully open. */
function SessionConfigContent(): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const chatError = useChatStore((state) => state.error)
  const [savingTeam, setSavingTeam] = useState(false)
  const [converting, setConverting] = useState(false)

  return (
    <div
      role="region"
      aria-label={label('chat.settings')}
      className="flex h-full flex-col gap-2 overflow-hidden border-b border-border/60 ps-6 pe-4 py-2"
    >
      <PanelHeader
        count={chat?.participants.length ?? 1}
        action={
          chat ? (
            <Button variant="outline" size="xs" onClick={() => setSavingTeam(true)}>
              {label('chat.saveAsTeam')}
            </Button>
          ) : null
        }
      />
      {chat ? (
        <ChatParticipants chat={chat} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <SessionHostCard />
          {chatError ? <p className="text-xs text-destructive">{chatError}</p> : null}
          <p className="text-xs text-muted-foreground">{label('chat.settings.empty')}</p>
          <div className="mt-auto">
            <PromoteParticipant busy={converting} onBusy={setConverting} />
          </div>
        </div>
      )}
      {chat ? <SaveTeamDialog chat={chat} open={savingTeam} onOpenChange={setSavingTeam} /> : null}
    </div>
  )
}

/**
 * Session settings that grow out of the top bar and push the chat down.
 * @surface session.configure - Configure the active session's participants and models.
 */
export function SessionConfigPanel({ open }: { open: boolean }): React.JSX.Element {
  const mounted = useMountedAfter(open, DURATION)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const count = useChatStore(
    (state) => state.chats.find((item) => item.sessionID === activeSessionID)?.participants.length
  )

  return (
    <div
      id="session-config"
      data-slot="session-config"
      className="shrink-0 overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none"
      style={{ height: open ? panelHeight(count ?? 1) : 0 }}
    >
      {mounted ? <SessionConfigContent /> : null}
    </div>
  )
}

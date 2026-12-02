import { PlusIcon, XIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { resolveModel } from '../../../../shared/agent-config'
import type { Chat, ChatParticipant } from '../../../../shared/chat-types'
import type { ModelRef } from '../../../../shared/types'
import { MetaText } from '@/components/common'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { chatCandidates, type ChatCandidate } from '@/components/shell/chat-candidates'
import { ParticipantRow } from '@/components/shell/chat-participant-picker'
import { ModelControl } from '@/components/shell/model-control'
import { useActiveSession } from '@/hooks/use-active-session'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { rosterOf, withModel, withSpendMode, withoutParticipant } from './roster-edits'

/** The picker shape for one participant, even when its agent is gone. */
function candidateOf(
  participant: ChatParticipant,
  byKey: Map<string, ChatCandidate>
): ChatCandidate {
  return (
    byKey.get(`${participant.kind}:${participant.id}`) ?? {
      key: `${participant.kind}:${participant.id}`,
      kind: participant.kind,
      id: participant.id,
      name: participant.name,
      color: participant.kind === 'agent' ? '#64748b' : '#6366f1',
      badge: participant.kind === 'opencode' ? 'OC' : undefined
    }
  )
}

/** The dashed row that opens a menu of candidates to add. */
export function AddParticipantMenu({
  available,
  disabled,
  onAdd
}: {
  available: ChatCandidate[]
  disabled?: boolean
  onAdd: (candidate: ChatCandidate) => void
}): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label('chat.addParticipant')}
        disabled={disabled || available.length === 0}
        className="flex w-full shrink-0 items-center justify-center gap-1.5 rounded-md border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground outline-none hover:border-foreground/30 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
      >
        <PlusIcon className="size-3.5" />
        {label('chat.addParticipant')}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {available.map((candidate) => (
          <DropdownMenuItem key={candidate.key} onClick={() => onAdd(candidate)}>
            {candidate.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Add one candidate the chat does not already have. */
function AddParticipant({ chat }: { chat: Chat }): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const update = useChatStore((state) => state.updateParticipants)
  const available = chatCandidates(bots, agents, showOpenCodeAgents).filter(
    (candidate) => !chat.participants.some((item) => `${item.kind}:${item.id}` === candidate.key)
  )

  return (
    <AddParticipantMenu
      available={available}
      onAdd={(candidate) =>
        void update({
          chatID: chat.id,
          participants: [
            ...rosterOf(chat),
            { kind: candidate.kind, id: candidate.id, name: candidate.name }
          ]
        })
      }
    />
  )
}

/** One participant: its model control, host badge, model slot, and remove. */
function ParticipantCard({
  chat,
  participant,
  candidate,
  host,
  model,
  onModelChange
}: {
  chat: Chat
  participant: ChatParticipant
  candidate: ChatCandidate
  host: boolean
  model?: ModelRef
  onModelChange: (model: ModelRef) => void
}): React.JSX.Element {
  const update = useChatStore((state) => state.updateParticipants)
  const paid = participant.spendMode === 'paid'

  return (
    <ParticipantRow
      candidate={candidate}
      detail={`@${participant.handle}`}
      size="default"
      controls={
        participant.kind === 'agent' ? (
          <ModelControl value={model} withReasoning={host} onChange={onModelChange} />
        ) : null
      }
    >
      {host ? (
        <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
          {label('chat.host')}
        </span>
      ) : null}
      {participant.kind === 'agent' ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-pressed={paid}
          aria-label={label('chat.participantPaid', { name: participant.name })}
          className="rounded-full border border-border px-2 text-[11px] text-muted-foreground aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-foreground"
          onClick={() =>
            void update({ chatID: chat.id, participants: withSpendMode(chat, participant, !paid) })
          }
        >
          {paid ? label('chat.spend.paid') : label('chat.spend.free')}
        </Button>
      ) : null}
      {host ? null : (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label('chat.removeParticipant', { name: participant.name })}
          onClick={() =>
            void update({ chatID: chat.id, participants: withoutParticipant(chat, participant) })
          }
        >
          <XIcon />
        </Button>
      )}
    </ParticipantRow>
  )
}

/** One row per participant, with its model, host badge and model slot. */
export function ChatParticipants({ chat }: { chat: Chat }): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const setModel = useAppStore((state) => state.setModel)
  const update = useChatStore((state) => state.updateParticipants)
  const session = useActiveSession()
  const error = useChatStore((state) => state.error)
  const defaultFreeModel = useAgentSettingsStore((state) => state.defaultFreeModel)
  const defaultPaidModel = useAgentSettingsStore((state) => state.defaultPaidModel)
  const project = useProjectStore((state) =>
    state.projects.find((item) => item.id === chat.projectID)
  )
  const byKey = new Map(chatCandidates(bots, agents, true).map((item) => [item.key, item]))
  const derivedModel = (participant: ChatParticipant): ModelRef | undefined => {
    if (participant.kind !== 'agent') return undefined
    const bot = bots.find((item) => item.id === participant.id)
    return resolveModel(
      bot?.profile,
      { freeModel: defaultFreeModel, paidModel: defaultPaidModel },
      participant.spendMode ?? 'free'
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pe-1">
        {chat.participants.map((participant) => {
          const host = participant.kind === 'agent' && participant.id === chat.botID
          return (
            <ParticipantCard
              key={participant.handle}
              chat={chat}
              participant={participant}
              candidate={candidateOf(participant, byKey)}
              host={host}
              model={
                host
                  ? (session?.model ?? derivedModel(participant))
                  : (participant.model ?? derivedModel(participant))
              }
              onModelChange={(model) => {
                if (host) void setModel(model)
                else
                  void update({
                    chatID: chat.id,
                    participants: withModel(chat, participant, model)
                  })
              }}
            />
          )
        })}
      </div>
      <div className="flex shrink-0 flex-col gap-1">
        <AddParticipant chat={chat} />
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        {chat.projectID || chat.teams?.length ? (
          <MetaText as="div" className="truncate">
            {chat.projectID
              ? project
                ? chat.projectTeamName
                  ? label('chat.projectTeam', { project: project.name, team: chat.projectTeamName })
                  : label('chat.project', { name: project.name })
                : label('sessions.project.roster')
              : label('chat.fromTeams', {
                  names: (chat.teams ?? []).map((team) => team.name).join(', ')
                })}
          </MetaText>
        ) : null}
      </div>
    </div>
  )
}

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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { chatCandidates, type ChatCandidate } from '@/components/shell/chat-candidates'
import { RosterParticipantRow, RosterTable } from '@/components/shell/chat-participant-picker'
import { ModelSelect, ReasoningSelect } from '@/components/shell/model-control'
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

/** One roster line for a participant: identity, model cell, status badges, and remove. */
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
    <RosterParticipantRow
      candidate={candidate}
      detail={`@${participant.handle}`}
      model={
        participant.kind === 'agent' ? (
          <ModelSelect
            value={model}
            ariaLabel={label('chat.modelFor', { name: participant.name })}
            className="w-full"
            onChange={onModelChange}
          />
        ) : (
          <MetaText className="truncate">{label('chat.opencodeAgent')}</MetaText>
        )
      }
      reasoning={
        participant.kind === 'agent' ? (
          <ReasoningSelect
            value={model}
            ariaLabel={label('chat.reasoningFor', { name: participant.name })}
            className="w-full"
            onChange={onModelChange}
          />
        ) : undefined
      }
      status={
        <>
          {host ? <Badge variant="secondary">{label('chat.host')}</Badge> : null}
          {participant.kind === 'agent' ? (
            <Badge
              variant={paid ? 'secondary' : 'outline'}
              className="cursor-pointer"
              render={
                <button
                  type="button"
                  aria-pressed={paid}
                  aria-label={label('chat.participantPaid', { name: participant.name })}
                  onClick={() =>
                    void update({
                      chatID: chat.id,
                      participants: withSpendMode(chat, participant, !paid)
                    })
                  }
                />
              }
            >
              {paid ? label('chat.spend.paid') : label('chat.spend.free')}
            </Badge>
          ) : null}
        </>
      }
      action={
        host ? undefined : (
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
        )
      }
    />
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
      <RosterTable
        rows={chat.participants.map((participant) => {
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
      />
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

import { PlusIcon, XIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { Chat, ChatParticipant } from '../../../../shared/chat-types'
import type { CreateChatParticipant } from '../../../../shared/chat-contracts'
import { MetaText } from '@/components/common'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { chatCandidates } from '@/components/shell/chat-candidates'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'

/** The roster as the update request wants it: identity, no resolved details. */
function rosterOf(chat: Chat): CreateChatParticipant[] {
  return chat.participants.map(({ kind, id, name, spendMode }) => ({
    kind,
    id,
    name,
    spendMode
  }))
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
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label('chat.addParticipant')}
        className="inline-flex size-5 items-center justify-center rounded-full border border-border text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <PlusIcon className="size-3" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {available.length === 0 ? (
          <DropdownMenuItem disabled>{label('chat.everyone')}</DropdownMenuItem>
        ) : (
          available.map((candidate) => (
            <DropdownMenuItem
              key={candidate.key}
              onClick={() =>
                void update({
                  chatID: chat.id,
                  participants: [
                    ...rosterOf(chat),
                    { kind: candidate.kind, id: candidate.id, name: candidate.name }
                  ]
                })
              }
            >
              {candidate.name}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Participants, spend mode, roster edits, and actions for the active chat. */
export function ChatParticipants({
  chat,
  action
}: {
  chat: Chat
  action?: React.ReactNode
}): React.JSX.Element {
  const update = useChatStore((state) => state.updateParticipants)
  const project = useProjectStore((state) =>
    state.projects.find((item) => item.id === chat.projectID)
  )
  const isHost = (participant: ChatParticipant): boolean =>
    participant.kind === 'agent' && participant.id === chat.botID

  const remove = (target: ChatParticipant): void => {
    void update({
      chatID: chat.id,
      participants: rosterOf(chat).filter(
        (item) => !(item.kind === target.kind && item.id === target.id)
      )
    })
  }

  return (
    <div className="border-b border-border/60 px-4 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <MetaText className="me-1">{label('chat.participants')}</MetaText>
        {chat.participants.map((participant) => (
          <span
            key={participant.handle}
            className="flex items-center gap-0.5 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground"
          >
            @{participant.handle}
            {participant.spendMode === 'paid' ? ` · ${label('chat.spend.paid')}` : ''}
            {isHost(participant) ? ` · ${label('chat.host')}` : ''}
            {isHost(participant) || chat.projectID ? null : (
              <button
                type="button"
                aria-label={label('chat.removeParticipant', { name: participant.name })}
                className="rounded-full p-0.5 leading-none text-muted-foreground hover:text-foreground"
                onClick={() => remove(participant)}
              >
                <XIcon className="size-3" />
              </button>
            )}
          </span>
        ))}
        {chat.projectID ? null : <AddParticipant chat={chat} />}
        {action ? <div className="ms-auto flex items-center">{action}</div> : null}
      </div>
      {chat.projectID ? (
        <MetaText as="div" className="mt-1">
          {project
            ? chat.projectTeamName
              ? label('chat.projectTeam', { project: project.name, team: chat.projectTeamName })
              : label('chat.project', { name: project.name })
            : label('sessions.project.roster')}
        </MetaText>
      ) : null}
      {chat.teams?.length ? (
        <MetaText as="div" className="mt-1">
          {label('chat.fromTeams', { names: chat.teams.map((team) => team.name).join(', ') })}
        </MetaText>
      ) : null}
    </div>
  )
}

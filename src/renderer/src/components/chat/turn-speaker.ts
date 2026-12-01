import type { Chat } from '../../../../shared/chat-types'
import type { AgentOption, Bot, ChatTurn } from '../../../../shared/types'
import { chatCandidates, type ChatCandidate } from '@/components/shell/chat-candidates'

/** The identity shown above one assistant turn group. */
export interface TurnSpeaker extends ChatCandidate {
  /** A handle or underlying OpenCode agent, shown after the name. */
  detail?: string
}

/** The chat, bots, and session fallback used to identify a speaker. */
export interface TurnSpeakerContext {
  chat?: Chat
  bots: Bot[]
  agents: AgentOption[]
  sessionBotID?: string
}

function participantDetail(chat: Chat | undefined, speaker: ChatCandidate): string | undefined {
  return chat?.participants.find((item) => item.kind === speaker.kind && item.id === speaker.id)
    ?.handle
}

/** Resolve who is speaking, preferring an explicit participant over the host. */
export function turnSpeaker(turn: ChatTurn, context: TurnSpeakerContext): TurnSpeaker | undefined {
  if (turn.role !== 'assistant') return undefined
  const candidates = chatCandidates(context.bots, context.agents, true)
  const agentID = turn.agent?.toLowerCase()
  const matched =
    agentID && context.chat
      ? candidates.find((candidate) => {
          const inChat = context.chat?.participants.some(
            (item) => item.kind === candidate.kind && item.id === candidate.id
          )
          if (!inChat) return false
          return candidate.id.toLowerCase() === agentID || candidate.name.toLowerCase() === agentID
        })
      : undefined
  const hostID = context.chat?.botID ?? context.sessionBotID
  const host = candidates.find((candidate) => candidate.kind === 'agent' && candidate.id === hostID)
  const chosen = matched ?? host
  if (chosen) {
    const handle = participantDetail(context.chat, chosen)
    const agent =
      turn.agent && turn.agent.toLowerCase() !== chosen.name.toLowerCase() ? turn.agent : undefined
    return {
      ...chosen,
      detail: handle && handle.toLowerCase() !== chosen.name.toLowerCase() ? `@${handle}` : agent
    }
  }
  const participant = context.chat?.participants.find((item) => item.kind === 'agent')
  if (!participant) return undefined
  return {
    key: `agent:${participant.id}`,
    kind: 'agent',
    id: participant.id,
    name: participant.name,
    color: '#71717a',
    detail: `@${participant.handle}`
  }
}

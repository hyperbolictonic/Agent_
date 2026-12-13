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

/** The parts of a candidate and a participant that identify the same agent. */
type Identity = Pick<ChatCandidate, 'kind' | 'id'>

/** Whether a candidate and a participant are the same agent. */
function sameAgent(left: Identity, right: Identity): boolean {
  return left.kind === right.kind && left.id === right.id
}

/** Whether a candidate was invited to the chat. */
function onRoster(chat: Chat | undefined, candidate: ChatCandidate): boolean {
  return chat?.participants.some((item) => sameAgent(item, candidate)) ?? false
}

function participantDetail(chat: Chat | undefined, speaker: ChatCandidate): string | undefined {
  return chat?.participants.find((item) => sameAgent(item, speaker))?.handle
}

/** Whether a candidate answers to an OpenCode agent id, by its own id or its name. */
function answersTo(candidate: ChatCandidate, agentID: string): boolean {
  return candidate.id.toLowerCase() === agentID || candidate.name.toLowerCase() === agentID
}

/**
 * The speaker an OpenCode agent id names. The roster is checked first, so a
 * participant keeps its handle, and a participant whose handle is the id
 * resolves even when its display name runs to several words. Off the roster only
 * an app agent can be named: OpenCode subagents never reach the candidates (the
 * catalog lists primary agents only), so an unrecognised OpenCode id is the
 * engine running the session - `build`, `plan` - and crediting it would relabel
 * every lead turn.
 */
function namedSpeaker(
  agentID: string,
  candidates: ChatCandidate[],
  chat: Chat | undefined
): ChatCandidate | undefined {
  const roster = candidates.filter((candidate) => onRoster(chat, candidate))
  return (
    roster.find((candidate) => answersTo(candidate, agentID)) ??
    roster.find((candidate) => participantDetail(chat, candidate)?.toLowerCase() === agentID) ??
    candidates.find((candidate) => candidate.kind === 'agent' && answersTo(candidate, agentID))
  )
}

/**
 * Resolve who is speaking from the OpenCode agent a turn records, then the host.
 *
 * A turn that names the host, names nothing, or names an id no candidate
 * answers to keeps the host, so legacy turns and lead turns read as before.
 */
export function turnSpeaker(turn: ChatTurn, context: TurnSpeakerContext): TurnSpeaker | undefined {
  if (turn.role !== 'assistant') return undefined
  const candidates = chatCandidates(context.bots, context.agents, true)
  const hostID = context.chat?.botID ?? context.sessionBotID
  const host = candidates.find((candidate) => candidate.kind === 'agent' && candidate.id === hostID)
  const named = turn.agent
    ? namedSpeaker(turn.agent.toLowerCase(), candidates, context.chat)
    : undefined
  const chosen = named && named.key !== host?.key ? named : host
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

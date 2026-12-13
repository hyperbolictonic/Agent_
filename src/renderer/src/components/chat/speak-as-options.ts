import type { Chat, ChatParticipant } from '../../../../shared/chat-types'
import type { ChatTurn } from '../../../../shared/types'
import type { ChatCandidate } from '@/components/shell/chat-candidates'

/** The option that leaves the session on the agent it already has. */
export const LEAD = 'lead'

/** The colour a participant falls back to when its agent left the catalogue. */
const NEUTRAL_COLOR = '#71717a'

/** One agent the next message can be answered by. */
export interface SpeakAsOption {
  /** `LEAD` for the host, otherwise the participant's handle. */
  value: string
  /** The agent's full name, in the menu and in the trigger's accessible name. */
  name: string
  /** The handle the coordinator calls it with, without the @. */
  handle: string
  /** Avatar identity, resolved from the roster so nothing is invented. */
  color: string
  src?: string
  background?: string | null
  badge?: string
}

/** The chat's host: the app agent that owns the session. */
export function chatHost(chat: Chat | undefined): ChatParticipant | undefined {
  if (!chat) return undefined
  return chat.participants.find((item) => item.kind === 'agent' && item.id === chat.botID)
}

/**
 * One participant as a choice, carrying the identity of the matching candidate.
 * An agent that left the catalogue keeps its name and handle on the neutral
 * avatar treatment rather than borrowing another agent's.
 */
function speakAsOption(
  participant: ChatParticipant,
  candidates: ChatCandidate[],
  value = participant.handle
): SpeakAsOption {
  const match = candidates.find(
    (candidate) => candidate.kind === participant.kind && candidate.id === participant.id
  )
  return {
    value,
    name: participant.name,
    handle: participant.handle,
    color: match?.color ?? NEUTRAL_COLOR,
    src: match?.src,
    background: match?.background,
    badge: match?.badge
  }
}

/**
 * The choices the selector offers, lead first, in roster order. Empty when the
 * roster offers no choice: no host to fall back to, or nobody else to answer.
 */
export function speakAsOptions(
  chat: Chat | undefined,
  candidates: ChatCandidate[] = []
): SpeakAsOption[] {
  const host = chatHost(chat)
  if (!chat || !host) return []
  const others = chat.participants.filter(
    (item) => item.handle !== host.handle && item.handle !== LEAD
  )
  if (others.length === 0) return []
  const lead = speakAsOption(host, candidates, LEAD)
  return [lead, ...others.map((item) => speakAsOption(item, candidates))]
}

/**
 * The agent id the last assistant turn records, or nothing before the first
 * answer. An OpenCode agent id is the one identity a specialist turn can be
 * restored from: a participant's handle or a bot id proves nothing about what
 * the engine runs.
 */
export function lastTurnAgent(turns: ChatTurn[] | undefined): string | undefined {
  for (let index = (turns?.length ?? 0) - 1; index >= 0; index -= 1) {
    const turn = turns?.[index]
    if (turn?.role === 'assistant' && turn.agent) return turn.agent
  }
  return undefined
}

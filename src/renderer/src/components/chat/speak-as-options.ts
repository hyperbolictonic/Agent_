import type { Chat, ChatParticipant } from '../../../../shared/chat-types'

/** The option that leaves the session on the agent it already has. */
export const LEAD = 'lead'

/** One agent the next message can be answered by. */
export interface SpeakAsOption {
  /** `LEAD` for the host, otherwise the participant's handle. */
  value: string
  /** The agent's full name, in the list and in the trigger's accessible name. */
  name: string
}

/** The chat's host: the app agent that owns the session. */
export function chatHost(chat: Chat | undefined): ChatParticipant | undefined {
  if (!chat) return undefined
  return chat.participants.find((item) => item.kind === 'agent' && item.id === chat.botID)
}

/**
 * The choices the selector offers, lead first. Empty when there is nothing to
 * choose: a roster of one, no host to fall back to, or no known current agent
 * to restore after a specialist turn.
 */
export function speakAsOptions(chat: Chat | undefined, leadKnown: boolean): SpeakAsOption[] {
  const host = chatHost(chat)
  if (!chat || !host || !leadKnown || chat.participants.length < 2) return []
  const others = chat.participants
    .filter((item) => item.handle !== host.handle && item.handle !== LEAD)
    .map((item) => ({ value: item.handle, name: item.name }))
  return [{ value: LEAD, name: host.name }, ...others]
}

import type { Chat, ChatParticipant } from '../../../../shared/chat-types'
import type { CreateChatParticipant } from '../../../../shared/chat-contracts'

/** The roster as the update request wants it: identity, no resolved details. */
export function rosterOf(chat: Chat): CreateChatParticipant[] {
  return chat.participants.map(({ kind, id, name, spendMode }) => ({
    kind,
    id,
    name,
    spendMode
  }))
}

/** The same roster with one participant's model slot switched. */
export function withSpendMode(
  chat: Chat,
  participant: ChatParticipant,
  paid: boolean
): CreateChatParticipant[] {
  return rosterOf(chat).map((item) =>
    item.kind === participant.kind && item.id === participant.id
      ? { ...item, spendMode: paid ? 'paid' : 'free' }
      : item
  )
}

/** The same roster without one participant. */
export function withoutParticipant(
  chat: Chat,
  participant: ChatParticipant
): CreateChatParticipant[] {
  return rosterOf(chat).filter(
    (item) => !(item.kind === participant.kind && item.id === participant.id)
  )
}

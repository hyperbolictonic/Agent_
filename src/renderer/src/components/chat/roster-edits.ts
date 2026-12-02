import type { Chat, ChatParticipant } from '../../../../shared/chat-types'
import type { CreateChatParticipant } from '../../../../shared/chat-contracts'
import type { ModelRef } from '../../../../shared/types'

/** The roster as the update request wants it: identity, no resolved details. */
export function rosterOf(chat: Chat): CreateChatParticipant[] {
  return chat.participants.map(({ kind, id, name, spendMode, model }) => ({
    kind,
    id,
    name,
    spendMode,
    model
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
      ? { ...item, spendMode: paid ? 'paid' : 'free', model: undefined }
      : item
  )
}

/** The same roster with one participant's model chosen for this session. */
export function withModel(
  chat: Chat,
  participant: ChatParticipant,
  model: ModelRef
): CreateChatParticipant[] {
  return rosterOf(chat).map((item) =>
    item.kind === participant.kind && item.id === participant.id ? { ...item, model } : item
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

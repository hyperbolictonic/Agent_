import { describe, expect, it } from 'vitest'
import type { Chat } from '../../../../shared/chat-types'
import { rosterOf, withSpendMode, withoutParticipant } from './roster-edits'

const chat: Chat = {
  id: 'chat_1',
  name: 'Launch',
  workspace: 'C:/work/launch',
  sessionID: 'ses_1',
  botID: 'bot_1',
  participants: [
    { kind: 'agent', id: 'bot_1', name: 'Ada', handle: 'ada', description: '', spendMode: 'free' },
    {
      kind: 'agent',
      id: 'bot_2',
      name: 'Grace',
      handle: 'grace',
      description: '',
      spendMode: 'paid'
    },
    { kind: 'opencode', id: 'plan', name: 'Plan', handle: 'plan', description: '' }
  ],
  createdAt: 0,
  updatedAt: 0
}

describe('roster edits', () => {
  it('sends identity only', () => {
    expect(rosterOf(chat)[0]).toEqual({
      kind: 'agent',
      id: 'bot_1',
      name: 'Ada',
      spendMode: 'free'
    })
  })

  it('switches one model slot and leaves the rest alone', () => {
    const next = withSpendMode(chat, chat.participants[0], true)
    expect(next.map((item) => item.spendMode)).toEqual(['paid', 'paid', undefined])
    expect(next[1].spendMode).toBe('paid')
  })

  it('removes one participant by kind and id', () => {
    const next = withoutParticipant(chat, chat.participants[1])
    expect(next.map((item) => item.id)).toEqual(['bot_1', 'plan'])
  })

  it('keeps the host row intact', () => {
    expect(rosterOf(chat)).toHaveLength(3)
  })
})

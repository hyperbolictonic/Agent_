import { describe, expect, it } from 'vitest'
import type { Chat } from '../../../../shared/chat-types'
import { rosterOf, withModel, withSpendMode, withoutParticipant } from './roster-edits'

const chat: Chat = {
  id: 'chat_1',
  name: 'Launch',
  workspace: 'C:/work/launch',
  sessionID: 'ses_1',
  botID: 'bot_1',
  participants: [
    {
      kind: 'agent',
      id: 'bot_1',
      name: 'Ada',
      handle: 'ada',
      description: '',
      spendMode: 'free',
      model: { providerID: 'opencode-go', id: 'qwen3.8-flash', variant: 'high' }
    },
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
  it('sends identity and the chosen model', () => {
    expect(rosterOf(chat)[0]).toEqual({
      kind: 'agent',
      id: 'bot_1',
      name: 'Ada',
      spendMode: 'free',
      model: { providerID: 'opencode-go', id: 'qwen3.8-flash', variant: 'high' }
    })
  })

  it('switches one model slot, clears its chosen model, and leaves the rest alone', () => {
    const next = withSpendMode(chat, chat.participants[0], true)
    expect(next.map((item) => item.spendMode)).toEqual(['paid', 'paid', undefined])
    expect(next[0].model).toBeUndefined()
    expect(next[1].spendMode).toBe('paid')
  })

  it('chooses a model for one participant', () => {
    const next = withModel(chat, chat.participants[1], {
      providerID: 'opencode-go',
      id: 'deepseek-v4.1-flash'
    })
    expect(next[1].model).toEqual({ providerID: 'opencode-go', id: 'deepseek-v4.1-flash' })
    expect(next[0].model).toEqual(chat.participants[0].model)
  })

  it('removes one participant by kind and id', () => {
    const next = withoutParticipant(chat, chat.participants[1])
    expect(next.map((item) => item.id)).toEqual(['bot_1', 'plan'])
  })

  it('keeps the host row intact', () => {
    expect(rosterOf(chat)).toHaveLength(3)
  })
})

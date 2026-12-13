import { describe, expect, it } from 'vitest'
import type { Chat } from '../../../../shared/chat-types'
import { LEAD, speakAsOptions } from './speak-as-options'

const chat: Chat = {
  id: 'chat_1',
  name: 'Launch',
  workspace: 'C:/work/launch',
  sessionID: 'ses_1',
  botID: 'bot_1',
  participants: [
    { kind: 'agent', id: 'bot_1', name: 'Ada', handle: 'ada', description: '' },
    { kind: 'agent', id: 'bot_2', name: 'Grace', handle: 'grace', description: '' },
    { kind: 'opencode', id: 'plan', name: 'Plan', handle: 'plan', description: '' }
  ],
  createdAt: 0,
  updatedAt: 0
}

describe('speak as options', () => {
  it('offers the host as the lead, then every other participant by handle', () => {
    expect(speakAsOptions(chat, true)).toEqual([
      { value: LEAD, name: 'Ada' },
      { value: 'grace', name: 'Grace' },
      { value: 'plan', name: 'Plan' }
    ])
  })

  it('offers nothing when the session has one participant', () => {
    expect(speakAsOptions({ ...chat, participants: [chat.participants[0]] }, true)).toEqual([])
  })

  it('offers nothing without a known current agent to restore', () => {
    expect(speakAsOptions(chat, false)).toEqual([])
  })

  it('offers nothing when no participant hosts the session', () => {
    expect(speakAsOptions({ ...chat, botID: 'bot_missing' }, true)).toEqual([])
  })

  it('keeps a participant whose handle matches the lead value out of the list', () => {
    const clash: Chat = {
      ...chat,
      participants: [...chat.participants, { ...chat.participants[1], id: 'bot_3', handle: LEAD }]
    }
    expect(speakAsOptions(clash, true).map((option) => option.value)).toEqual([
      LEAD,
      'grace',
      'plan'
    ])
  })
})

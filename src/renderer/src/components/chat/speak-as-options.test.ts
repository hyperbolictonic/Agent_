import { describe, expect, it } from 'vitest'
import type { Chat } from '../../../../shared/chat-types'
import type { ChatTurn } from '../../../../shared/types'
import type { ChatCandidate } from '@/components/shell/chat-candidates'
import { LEAD, lastTurnAgent, speakAsOptions } from './speak-as-options'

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

const ada: ChatCandidate = {
  key: 'agent:bot_1',
  kind: 'agent',
  id: 'bot_1',
  name: 'Ada',
  color: '#111111',
  src: 'brand/ada.png',
  background: '#f4f4f5'
}

const candidate: ChatCandidate = {
  key: 'opencode:plan',
  kind: 'opencode',
  id: 'plan',
  name: 'Plan',
  color: '#6366f1',
  badge: 'OC'
}

const turn = (over: Partial<ChatTurn>): ChatTurn => ({
  id: 'turn_1',
  role: 'assistant',
  createdAt: 0,
  parts: [],
  ...over
})

describe('speak as options', () => {
  it('offers the host as the lead, then every other participant by handle', () => {
    expect(speakAsOptions(chat).map((option) => option.value)).toEqual([LEAD, 'grace', 'plan'])
    expect(speakAsOptions(chat).map((option) => option.name)).toEqual(['Ada', 'Grace', 'Plan'])
  })

  it('offers nothing when the session has one participant', () => {
    expect(speakAsOptions({ ...chat, participants: [chat.participants[0]] })).toEqual([])
  })

  it('offers nothing when no participant hosts the session', () => {
    expect(speakAsOptions({ ...chat, botID: 'bot_missing' })).toEqual([])
  })

  it('keeps a participant whose handle matches the lead value out of the list', () => {
    const clash: Chat = {
      ...chat,
      participants: [...chat.participants, { ...chat.participants[1], id: 'bot_3', handle: LEAD }]
    }
    expect(speakAsOptions(clash).map((option) => option.value)).toEqual([LEAD, 'grace', 'plan'])
  })

  it('carries the roster identity of a participant that is still in the catalogue', () => {
    const [lead, , plan] = speakAsOptions(chat, [ada, candidate])
    expect(lead).toMatchObject({ handle: 'ada', color: '#111111', src: 'brand/ada.png' })
    expect(lead.background).toBe('#f4f4f5')
    expect(plan).toMatchObject({ handle: 'plan', color: '#6366f1', badge: 'OC' })
  })

  it('falls back to the neutral avatar for an agent the catalogue no longer has', () => {
    const [lead] = speakAsOptions(chat, [candidate])
    expect(lead).toMatchObject({ name: 'Ada', color: '#71717a' })
    expect(lead.src).toBeUndefined()
    expect(lead.badge).toBeUndefined()
  })
})

describe('last turn agent', () => {
  it('reads the agent of the most recent assistant turn', () => {
    const turns = [
      turn({ id: 'a', role: 'user' }),
      turn({ id: 'b', agent: 'ada' }),
      turn({ id: 'c', role: 'user' }),
      turn({ id: 'd', agent: 'build' })
    ]
    expect(lastTurnAgent(turns)).toBe('build')
  })

  it('skips assistant turns that recorded no agent', () => {
    const turns = [turn({ id: 'a', agent: 'ada' }), turn({ id: 'b' })]
    expect(lastTurnAgent(turns)).toBe('ada')
  })

  it('has nothing to restore before the first answer', () => {
    expect(lastTurnAgent([])).toBeUndefined()
    expect(lastTurnAgent(undefined)).toBeUndefined()
    expect(lastTurnAgent([turn({ id: 'a', role: 'user' })])).toBeUndefined()
  })
})

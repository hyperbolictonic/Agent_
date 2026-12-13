import { describe, expect, it } from 'vitest'
import type { Chat, ChatParticipant } from '../../../../shared/chat-types'
import type { AgentOption, Bot, ChatTurn } from '../../../../shared/types'
import { OPEN_CODE_COLOR } from '@/components/shell/agent-avatar'
import { turnSpeaker, type TurnSpeakerContext } from './turn-speaker'

const hostBot: Bot = {
  id: 'bot_assistant',
  name: 'Assistant',
  color: '#f97316',
  createdAt: 0,
  workspace: 'C:/agents/assistant',
  profile: { roleID: 'general', skillIDs: [] }
}

const specialistBot: Bot = {
  id: 'bot_dgsg',
  name: 'dgsg',
  color: '#22d3ee',
  createdAt: 0,
  workspace: 'C:/agents/dgsg',
  profile: { roleID: 'general', skillIDs: [] }
}

const uiBuilder: AgentOption = { id: 'ui-builder', name: 'UI Builder', mode: 'all' }

const docsBot: Bot = {
  id: 'bot_docs',
  name: 'Documentation Maintainer',
  color: '#a3e635',
  createdAt: 0,
  workspace: 'C:/agents/docs',
  profile: { roleID: 'general', skillIDs: [] }
}

const coordinatorBot: Bot = {
  id: 'bot_coordinator',
  name: 'Coordinator',
  color: '#818cf8',
  createdAt: 0,
  workspace: 'C:/agents/coordinator',
  profile: { roleID: 'general', skillIDs: [] }
}

const hostMember: ChatParticipant = {
  kind: 'agent',
  id: hostBot.id,
  name: hostBot.name,
  handle: 'assistant',
  description: 'The agent that owns this session.'
}

const invitedMember: ChatParticipant = {
  kind: 'opencode',
  id: uiBuilder.id,
  name: uiBuilder.name,
  handle: uiBuilder.id,
  description: 'An OpenCode agent on the roster.'
}

const docsMember: ChatParticipant = {
  kind: 'agent',
  id: docsBot.id,
  name: docsBot.name,
  handle: 'documentation-maintainer',
  description: 'Keeps the written record current.'
}

/** A host renamed after the chat started, so its handle kept the old name. */
const coordinatorMember: ChatParticipant = {
  kind: 'agent',
  id: coordinatorBot.id,
  name: coordinatorBot.name,
  handle: 'assistant',
  description: 'The agent that owns this session.'
}

function chatWith(participants: ChatParticipant[], botID = hostBot.id): Chat {
  return {
    id: 'chat_1',
    name: 'Greeting',
    workspace: 'C:/agents/chats/greeting',
    sessionID: 'ses_1',
    botID,
    participants,
    createdAt: 0,
    updatedAt: 0
  }
}

function assistantTurn(agent?: string): ChatTurn {
  return { id: 'msg_1', role: 'assistant', createdAt: 0, parts: [], ...(agent ? { agent } : {}) }
}

/** A chat whose roster holds the host and one OpenCode agent. */
function invitedChat(): TurnSpeakerContext {
  return {
    chat: chatWith([hostMember, invitedMember]),
    bots: [hostBot, specialistBot],
    agents: [uiBuilder]
  }
}

describe('turnSpeaker', () => {
  it('credits a participant that answers to the agent id and keeps its handle', () => {
    expect(turnSpeaker(assistantTurn('ui-builder'), invitedChat())).toEqual({
      key: 'opencode:ui-builder',
      kind: 'opencode',
      id: 'ui-builder',
      name: 'UI Builder',
      color: OPEN_CODE_COLOR,
      badge: 'OC',
      detail: '@ui-builder'
    })
  })

  it('credits a roster participant whose handle is the agent id', () => {
    const context: TurnSpeakerContext = {
      chat: chatWith([hostMember, docsMember]),
      bots: [hostBot, docsBot],
      agents: [uiBuilder]
    }
    const speaker = turnSpeaker(assistantTurn('documentation-maintainer'), context)
    expect(speaker).toMatchObject({
      key: 'agent:bot_docs',
      kind: 'agent',
      id: 'bot_docs',
      name: 'Documentation Maintainer',
      color: docsBot.color
    })
    expect(speaker?.detail).toBe('@documentation-maintainer')
  })

  it("keeps the host when the agent id is the host's handle", () => {
    const context: TurnSpeakerContext = {
      chat: chatWith([coordinatorMember, invitedMember], coordinatorBot.id),
      bots: [coordinatorBot, hostBot],
      agents: [uiBuilder]
    }
    const speaker = turnSpeaker(assistantTurn('assistant'), context)
    expect(speaker).toMatchObject({ key: 'agent:bot_coordinator', name: 'Coordinator' })
    expect(speaker?.detail).toBe('@assistant')
  })

  it('credits a specialist that is not on the roster, without a handle or badge', () => {
    const speaker = turnSpeaker(assistantTurn('dgsg'), invitedChat())
    expect(speaker).toMatchObject({
      key: 'agent:bot_dgsg',
      kind: 'agent',
      id: 'bot_dgsg',
      name: 'dgsg',
      color: specialistBot.color
    })
    expect(speaker?.detail).toBeUndefined()
    expect(speaker?.badge).toBeUndefined()
  })

  it('returns the host when the turn names the host', () => {
    const speaker = turnSpeaker(assistantTurn('assistant'), invitedChat())
    expect(speaker).toMatchObject({ key: 'agent:bot_assistant', name: 'Assistant' })
    expect(speaker?.detail).toBeUndefined()
  })

  it('returns the host for an agent id nothing answers to', () => {
    expect(turnSpeaker(assistantTurn('ui-designer'), invitedChat())).toMatchObject({
      key: 'agent:bot_assistant'
    })
  })

  it('returns the host when the turn records no agent', () => {
    expect(turnSpeaker(assistantTurn(), invitedChat())).toMatchObject({
      key: 'agent:bot_assistant'
    })
  })

  it('resolves a non-host agent from bots when there is no chat', () => {
    const context: TurnSpeakerContext = {
      bots: [hostBot, specialistBot],
      agents: [uiBuilder],
      sessionBotID: hostBot.id
    }
    expect(turnSpeaker(assistantTurn('dgsg'), context)).toMatchObject({ key: 'agent:bot_dgsg' })
    expect(turnSpeaker(assistantTurn('assistant'), context)).toMatchObject({
      key: 'agent:bot_assistant'
    })
  })
})

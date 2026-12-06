import { describe, expect, it } from 'vitest'
import type { AgentOption, Bot } from '../../../../shared/types'
import { AGENT_ICON_PACKS, agentIconFor } from '@/lib/agent-icons'
import { OPEN_CODE_COLOR } from './agent-avatar'
import { botCandidate, chatCandidates, openCodeCandidate } from './chat-candidates'

const pack = AGENT_ICON_PACKS[0]
const avatar = { kind: 'icon', pack: pack.id, role: Object.keys(pack.roles)[0] } as const

const bot: Bot = {
  id: 'bot_1',
  name: 'Reviewer',
  color: '#123456',
  createdAt: 0,
  workspace: 'C:/work',
  profile: {},
  avatar,
  avatarBackground: '#ff0000'
} as Bot

const agent: AgentOption = { id: 'build', name: 'Build', mode: 'primary' }

describe('botCandidate', () => {
  it('maps the avatar and background onto the candidate', () => {
    expect(botCandidate(bot)).toEqual({
      key: 'agent:bot_1',
      kind: 'agent',
      id: 'bot_1',
      name: 'Reviewer',
      color: '#123456',
      src: agentIconFor(avatar),
      background: '#ff0000'
    })
  })

  it('resolves a bundled icon to its asset URL', () => {
    expect(botCandidate(bot).src).toBe(agentIconFor(avatar))
    expect(botCandidate(bot).src).toBeTruthy()
  })

  it('leaves src undefined without an avatar', () => {
    expect(botCandidate({ ...bot, avatar: undefined }).src).toBeUndefined()
  })
})

describe('openCodeCandidate', () => {
  it('uses the neutral colour and the OC badge with no icon source', () => {
    expect(openCodeCandidate(agent)).toEqual({
      key: 'opencode:build',
      kind: 'opencode',
      id: 'build',
      name: 'Build',
      color: OPEN_CODE_COLOR,
      badge: 'OC'
    })
    expect(openCodeCandidate(agent).src).toBeUndefined()
  })
})

describe('chatCandidates', () => {
  it('lists app agents before OpenCode agents', () => {
    const candidates = chatCandidates([bot], [agent])
    expect(candidates.map((candidate) => candidate.key)).toEqual(['agent:bot_1', 'opencode:build'])
  })

  it('drops OpenCode agents when they are excluded', () => {
    const candidates = chatCandidates([bot], [agent], false)
    expect(candidates.map((candidate) => candidate.key)).toEqual(['agent:bot_1'])
  })
})

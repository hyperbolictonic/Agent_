import { describe, expect, it, vi } from 'vitest'
import type { SessionSummary } from '../../shared/types'
import { SessionAgentResolver } from './session-agent'

/** A session row with only the fields the resolver reads. */
function session(id: string, botID: string): SessionSummary {
  return { id, botID, title: id, createdAt: 0, updatedAt: 0 }
}

describe('SessionAgentResolver', () => {
  it('uses the chat record without enumerating sessions', async () => {
    const sessions = vi.fn(async () => [])
    const resolver = new SessionAgentResolver({
      chatBot: async (id) => (id === 'chat-session' ? 'bot-chat' : null),
      sessions
    })

    await expect(resolver.resolve('chat-session')).resolves.toBe('bot-chat')
    expect(sessions).not.toHaveBeenCalled()
  })

  it('finds a plain session in its bot workspace', async () => {
    const resolver = new SessionAgentResolver({
      chatBot: async () => null,
      sessions: async () => [session('plain-session', 'bot-workspace')]
    })

    await expect(resolver.resolve('plain-session')).resolves.toBe('bot-workspace')
  })

  it('caches a positive owner so one lookup serves later proposals', async () => {
    const sessions = vi.fn(async () => [session('plain-session', 'bot-workspace')])
    const resolver = new SessionAgentResolver({ chatBot: async () => null, sessions })

    await resolver.resolve('plain-session')
    await resolver.resolve('plain-session')

    expect(sessions).toHaveBeenCalledTimes(1)
  })

  it('does not cache a miss, so a just-created session can resolve later', async () => {
    const sessions = vi
      .fn<() => Promise<SessionSummary[]>>()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([session('new-session', 'bot-1')])
    const resolver = new SessionAgentResolver({ chatBot: async () => null, sessions })

    await expect(resolver.resolve('new-session')).resolves.toBeNull()
    await expect(resolver.resolve('new-session')).resolves.toBe('bot-1')
  })

  it('returns null when the chat or session read fails', async () => {
    const resolver = new SessionAgentResolver({
      chatBot: async () => {
        throw new Error('chats unavailable')
      },
      sessions: async () => []
    })

    await expect(resolver.resolve('session-1')).resolves.toBeNull()
  })
})

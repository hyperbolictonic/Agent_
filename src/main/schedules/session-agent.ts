import type { SessionSummary } from '../../shared/types'

/** What the resolver needs: the chat link first, then a session enumeration. */
export interface SessionAgentSources {
  /** The bot a chat says owns the session, or null when it is not a chat. */
  chatBot(sessionID: string): Promise<string | null>
  /** Every session the app can enumerate, each tagged with its bot. */
  sessions(): Promise<SessionSummary[]>
}

/**
 * Resolve the bot that owns a session. A chat record is the cheap, authoritative
 * answer; a plain session is found by listing the workspaces, which also covers
 * sessions created outside the app's chat flow. A positive answer is cached
 * because an owner never changes; a miss is retried so a session created a
 * moment ago can still resolve.
 */
export class SessionAgentResolver {
  private readonly cache = new Map<string, string>()

  constructor(private readonly sources: SessionAgentSources) {}

  /** The owning bot id, or null when the session is unknown or unreadable. */
  async resolve(sessionID: string): Promise<string | null> {
    const cached = this.cache.get(sessionID)
    if (cached) return cached
    try {
      const fromChat = await this.sources.chatBot(sessionID)
      if (fromChat) {
        this.cache.set(sessionID, fromChat)
        return fromChat
      }
      const owner = (await this.sources.sessions()).find((item) => item.id === sessionID)?.botID
      if (owner) this.cache.set(sessionID, owner)
      return owner ?? null
    } catch {
      return null
    }
  }
}

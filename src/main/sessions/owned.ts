import type { SessionSummary } from '../../shared/types'
import type { OpenCodePort } from '../opencode/port'

/** One workspace that may own sessions: a bot's, or a chat's. */
export interface SessionWorkspace {
  directory: string
  botID: string
}

/** Every workspace the app can ask for sessions, bots first then chats. */
export function sessionDirectories(
  bots: readonly { id: string; workspace: string }[],
  chats: readonly { workspace: string; botID: string }[]
): SessionWorkspace[] {
  return [
    ...bots.map((bot) => ({ directory: bot.workspace, botID: bot.id })),
    ...chats.map((chat) => ({ directory: chat.workspace, botID: chat.botID }))
  ]
}

/**
 * List sessions across every workspace, de-duplicated and newest first. A chat
 * folder nested in a bot folder is listed twice, so the id set keeps one row.
 */
export async function listSessions(
  port: Pick<OpenCodePort, 'sessions'>,
  sources: readonly SessionWorkspace[]
): Promise<SessionSummary[]> {
  const results = await Promise.allSettled(
    sources.map((item) => port.sessions(item.directory, item.botID))
  )
  if (sources.length > 0 && results.every((result) => result.status === 'rejected')) {
    throw results[0].reason
  }
  const seen = new Set<string>()
  return results
    .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
    .filter((session) => {
      if (seen.has(session.id)) return false
      seen.add(session.id)
      return true
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

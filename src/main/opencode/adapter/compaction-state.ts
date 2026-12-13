import type { CompactionState } from '../port'
import type { OpenCodeConnection } from './connection'

/**
 * What became of one admitted compaction. The message may not exist yet when the
 * wait raced, so a missing or unreadable message is `unknown` rather than an error.
 */
export async function compactionState(
  connection: OpenCodeConnection,
  sessionID: string,
  messageID: string
): Promise<CompactionState> {
  const client = await connection.connect()
  const message = await client.session.message.get({ sessionID, messageID }).catch(() => null)
  if (!message || message.type !== 'compaction') return 'unknown'
  switch (message.status) {
    case 'completed':
    case 'failed':
    case 'running':
      return message.status
    default:
      return 'unknown'
  }
}

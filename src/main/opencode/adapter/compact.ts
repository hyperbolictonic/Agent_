import type { OpenCodeConnection } from './connection'

/**
 * Ask OpenCode to compact a session's history into one summary.
 *
 * The server durably admits the request and returns the queued compaction item,
 * so the summary runs at the session's next step boundary. Resolving here proves
 * the compaction was accepted, not that the summary has finished. The returned id
 * is the admitted message, which later reports whether the summary completed.
 */
export async function compactSession(
  connection: OpenCodeConnection,
  sessionID: string
): Promise<{ id: string }> {
  const client = await connection.connect()
  const compaction = await client.session.compact({ sessionID })
  return { id: compaction.id }
}

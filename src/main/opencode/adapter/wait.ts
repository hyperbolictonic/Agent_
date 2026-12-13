import type { OpenCodeConnection } from './connection'

/**
 * Resolve when a session's agent loop is idle, so work that was steered into it
 * (such as a compaction) has run rather than merely been admitted.
 */
export async function waitSession(
  connection: OpenCodeConnection,
  sessionID: string
): Promise<void> {
  const client = await connection.connect()
  await client.experimental.session.wait({ sessionID })
}

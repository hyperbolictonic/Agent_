import type { OpenCodeConnection } from './connection'

/** Count the messages a session has queued but not delivered yet. */
export async function inbox(connection: OpenCodeConnection, sessionID: string): Promise<number> {
  const client = await connection.connect()
  const items = await client.session.inbox.list({ sessionID })
  return items.length
}

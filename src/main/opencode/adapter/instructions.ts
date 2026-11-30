import type { OpenCodeConnection } from './connection'

/** Set one API-managed instruction entry on a session. */
export async function setInstruction(
  connection: OpenCodeConnection,
  sessionID: string,
  key: string,
  value: string
): Promise<void> {
  const client = await connection.connect()
  await client.experimental.session.instructions.entry.put({
    sessionID,
    key,
    value: value as never
  })
}

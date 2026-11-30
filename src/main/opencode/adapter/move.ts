import type { OpenCodeConnection } from './connection'

/** Move an existing session to another project directory. */
export async function moveSession(
  connection: OpenCodeConnection,
  sessionID: string,
  directory: string
): Promise<void> {
  const client = await connection.connect()
  await client.session.move({ sessionID, directory: directory as never })
}

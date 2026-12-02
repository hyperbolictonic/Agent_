import type { OpenCodeConnection } from './connection'

/** Fork a session, copying its history into a child that can run separately. */
export async function forkSession(
  connection: OpenCodeConnection,
  sessionID: string
): Promise<{ id: string; title: string }> {
  const client = await connection.connect()
  const child = await client.session.fork({ sessionID })
  return { id: child.id, title: child.title ?? 'Forked session' }
}

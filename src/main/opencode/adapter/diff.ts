import type { TurnFileDiff } from '../../../shared/git'
import type { OpenCodeConnection } from './connection'

/**
 * The files a session changed between two snapshots. Without a range OpenCode
 * compares the whole session; a reply passes its own start and end.
 */
export async function sessionDiff(
  connection: OpenCodeConnection,
  sessionID: string,
  from?: string,
  to?: string
): Promise<TurnFileDiff[]> {
  const client = await connection.connect()
  const files = await client.session.diff({ sessionID, from, to })
  return files.map((file) => ({
    file: file.file,
    patch: file.patch,
    additions: file.additions,
    deletions: file.deletions,
    status: file.status,
    more: file.more
  }))
}

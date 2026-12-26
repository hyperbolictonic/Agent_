import type { MessageDelivery, PendingMessage } from '../../../shared/prompt-types'
import { toPendingMessage } from '../normalize'
import type { OpenCodeConnection } from './connection'

/** Count the messages a session has queued but not delivered yet. */
export async function inbox(connection: OpenCodeConnection, sessionID: string): Promise<number> {
  const client = await connection.connect()
  const items = await client.session.inbox.list({ sessionID })
  return items.length
}

/** The user messages a session has queued but not delivered yet, oldest first. */
export async function inboxMessages(
  connection: OpenCodeConnection,
  sessionID: string
): Promise<PendingMessage[]> {
  const client = await connection.connect()
  const items = await client.session.inbox.list({ sessionID })
  return items
    .map((item) => toPendingMessage(item))
    .filter((item): item is PendingMessage => item !== null)
}

/** Change one pending message's delivery mode. */
export async function setInboxDelivery(
  connection: OpenCodeConnection,
  sessionID: string,
  inboxID: string,
  delivery: MessageDelivery
): Promise<void> {
  const client = await connection.connect()
  await client.session.inbox.update({ sessionID, inboxID, delivery })
}

/**
 * Whether a compaction is still queued for a session. The inbox lists work the
 * agent loop has not taken yet, so a completed compaction is not reported here;
 * this answers "still waiting to run", not "still summarising".
 */
export async function compactionPending(
  connection: OpenCodeConnection,
  sessionID: string
): Promise<boolean> {
  const client = await connection.connect()
  const items = await client.session.inbox.list({ sessionID })
  return items.some((item) => item.type === 'compaction')
}

/** Drop every message a session has queued but not delivered; returns how many. */
export async function clearInbox(connection: OpenCodeConnection, sessionID: string): Promise<number> {
  const client = await connection.connect()
  const items = await client.session.inbox.list({ sessionID })
  for (const item of items) await client.session.inbox.cancel({ sessionID, inboxID: item.id })
  return items.length
}

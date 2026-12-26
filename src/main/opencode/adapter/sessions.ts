import type { PromptOptions } from '../../../shared/prompt-types'
import type { ChatTurn, ModelRef, SessionSummary } from '../../../shared/types'
import { toChatTurns, toSessionSummary, type RawMessage } from '../normalize'
import type { CreateSessionRequest } from '../port'
import type { Client, OpenCodeConnection } from './connection'

/** The session's own directory, which scopes its client-MCP tools. */
export async function sessionDirectory(
  connection: OpenCodeConnection,
  sessionID: string
): Promise<string | null> {
  const client = await connection.connect()
  try {
    const info = await client.session.get({ sessionID })
    return info.location.directory
  } catch {
    return null
  }
}

/** How many messages one read asks for; the server may cap it lower. */
const MESSAGE_PAGE = 200
/** A transcript that never ends is a bug, not a long conversation. */
const MAX_MESSAGE_PAGES = 50

/**
 * Read a whole transcript. One call returns only a bounded window (50 by
 * default) of the oldest messages, so a session past that size would hide the
 * newest turns; every page is followed until the cursor runs out.
 */
async function readAllMessages(client: Client, sessionID: string): Promise<RawMessage[]> {
  const messages: RawMessage[] = []
  const seen = new Set<string>()
  let cursor: string | undefined
  for (let page = 0; page < MAX_MESSAGE_PAGES; page += 1) {
    // A cursor carries its own direction, so the server rejects it beside order.
    const result = await client.message.list(
      cursor === undefined
        ? { sessionID, order: 'asc', limit: MESSAGE_PAGE }
        : { sessionID, cursor, limit: MESSAGE_PAGE }
    )
    const batch = result.data as unknown as RawMessage[]
    // An overlapping page would duplicate turns, so only unseen messages count.
    const fresh = batch.filter((message) => !seen.has(message.id))
    for (const message of fresh) {
      seen.add(message.id)
      messages.push(message)
    }
    const next = result.cursor?.next ?? undefined
    // A missing or repeated cursor ends the walk; so does an empty page.
    if (batch.length === 0 || next === undefined || next === cursor) return messages
    cursor = next
  }
  return messages
}

/** Own session lifecycle, prompts, and model/agent switching. */
export class OpenCodeSessions {
  constructor(private readonly connection: OpenCodeConnection) {}

  async list(directory: string, botID: string): Promise<SessionSummary[]> {
    const client = await this.connection.connect()
    const result = await client.session.list({ directory, order: 'desc', limit: 100 })
    return result.data.map((info) => toSessionSummary(info, botID))
  }

  async create(input: CreateSessionRequest): Promise<SessionSummary> {
    const client = await this.connection.connect()
    const session = await client.session.create({
      location: { directory: input.directory },
      title: input.title,
      agent: input.agent,
      model: input.model
    })
    return toSessionSummary(session, input.botID)
  }

  async messages(sessionID: string): Promise<ChatTurn[]> {
    const client = await this.connection.connect()
    // The workspace root lets an image a tool saved be addressed as a relative
    // path the renderer can fetch over `agent-file://`. Asked for alongside the
    // messages so a transcript read costs one round trip, not two.
    const [directory, messages] = await Promise.all([
      sessionDirectory(this.connection, sessionID),
      readAllMessages(client, sessionID)
    ])
    return toChatTurns(messages, directory)
  }

  async prompt(sessionID: string, text: string, options: PromptOptions = {}): Promise<void> {
    const client = await this.connection.connect()
    await client.session.prompt({
      sessionID,
      text,
      id: options.id,
      delivery: options.delivery,
      files: options.files
    })
  }

  async interrupt(sessionID: string): Promise<void> {
    const client = await this.connection.connect()
    await client.session.interrupt({ sessionID })
  }

  async setModel(sessionID: string, model: ModelRef): Promise<void> {
    const client = await this.connection.connect()
    await client.session.switchModel({ sessionID, model })
  }

  async setAgent(sessionID: string, agent: string): Promise<void> {
    const client = await this.connection.connect()
    await client.session.switchAgent({ sessionID, agent })
  }

  async rename(sessionID: string, title: string): Promise<void> {
    const client = await this.connection.connect()
    await client.session.update({ sessionID, title })
  }

  async remove(sessionID: string): Promise<void> {
    const client = await this.connection.connect()
    await client.session.remove({ sessionID })
  }
}

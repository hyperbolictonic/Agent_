import type { ChatTurn, ModelRef, SessionSummary } from '../../../shared/types'
import { toChatTurns, toSessionSummary, type RawMessage } from '../normalize'
import type { CreateSessionRequest } from '../port'
import type { OpenCodeConnection } from './connection'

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
    const result = await client.message.list({ sessionID, order: 'asc' })
    return toChatTurns(result.data as unknown as RawMessage[])
  }

  async prompt(sessionID: string, text: string, delivery?: 'queue' | 'steer'): Promise<void> {
    const client = await this.connection.connect()
    await client.session.prompt({ sessionID, text, delivery })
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

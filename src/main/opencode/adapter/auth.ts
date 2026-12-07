import { isIntegrationAttemptNotFoundError } from '@opencode/client'
import type { McpAuthAttempt, McpAuthStatus } from '../../../shared/mcp'
import type { OpenCodeConnection } from './connection'

/** The attempt a status, complete or cancel call names. */
interface AttemptRef {
  integrationID: string
  attemptID: string
}

/** Run an MCP server's OAuth sign-in through OpenCode, without a terminal. */
export class OpenCodeAuth {
  constructor(private readonly connection: OpenCodeConnection) {}

  /** Begin sign-in and describe where the user has to go. */
  async start(directory: string, server: string): Promise<McpAuthAttempt> {
    const client = await this.connection.connect()
    const listed = await client.mcp.list({ location: { directory } })
    const found = listed.data.find((item) => item.name === server)
    if (!found) throw new Error(`MCP server "${server}" is not configured for this workspace.`)
    const integrationID = found.integrationID
    if (!integrationID) throw new Error(`OpenCode has no sign-in information for "${server}".`)

    const info = await client.integration.get({ integrationID, location: { directory } })
    const method = info.data.methods.find((item) => item.type === 'oauth')
    if (!method) throw new Error(`"${server}" does not use OAuth sign-in.`)

    const result = await client.integration.oauth.connect({
      integrationID,
      methodID: method.id,
      location: { directory }
    })
    const attempt = result.data
    return {
      server,
      integrationID,
      attemptID: attempt.attemptID,
      url: attempt.url,
      instructions: attempt.instructions,
      mode: attempt.mode,
      paste: attempt.paste,
      expires: attempt.time.expires
    }
  }

  /** Read an attempt's current state; only a failure carries a reason. */
  async status(directory: string, attempt: AttemptRef): Promise<McpAuthStatus> {
    const client = await this.connection.connect()
    const result = await client.integration.oauth.status({
      integrationID: attempt.integrationID,
      attemptID: attempt.attemptID,
      location: { directory }
    })
    const state = result.data
    if (state.status === 'failed') return { status: 'failed', message: state.message }
    return { status: state.status }
  }

  /** Finish an attempt with the code the provider showed the user. */
  async complete(directory: string, attempt: AttemptRef, code: string): Promise<void> {
    const client = await this.connection.connect()
    await client.integration.oauth.complete({
      integrationID: attempt.integrationID,
      attemptID: attempt.attemptID,
      code,
      location: { directory }
    })
  }

  /** Abandon an attempt; one already finished or expired is already cancelled. */
  async cancel(directory: string, attempt: AttemptRef): Promise<void> {
    const client = await this.connection.connect()
    try {
      await client.integration.oauth.cancel({
        integrationID: attempt.integrationID,
        attemptID: attempt.attemptID,
        location: { directory }
      })
    } catch (error) {
      if (!isIntegrationAttemptNotFoundError(error)) throw error
    }
  }
}

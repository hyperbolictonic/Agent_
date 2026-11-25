import type { OpenCodeConnection } from './connection'

/** Answer pending tool-permission requests from the UI. */
export class OpenCodePermissions {
  constructor(private readonly connection: OpenCodeConnection) {}

  async reply(
    sessionID: string,
    requestID: string,
    decision: 'once' | 'always' | 'reject'
  ): Promise<void> {
    const client = await this.connection.connect()
    await client.permission.reply({ sessionID, requestID, decision })
  }
}

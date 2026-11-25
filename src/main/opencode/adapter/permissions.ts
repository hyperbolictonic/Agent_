import type { ApprovalPart } from '../../../shared/types'
import { toApprovalPart } from '../normalize'
import type { OpenCodeConnection } from './connection'

/** Answer pending tool-permission requests from the UI. */
export class OpenCodePermissions {
  constructor(private readonly connection: OpenCodeConnection) {}

  async pending(directory: string): Promise<ApprovalPart[]> {
    const client = await this.connection.connect()
    const result = await client.permission.request.list({ location: { directory } })
    return result.data.map(toApprovalPart)
  }

  async reply(
    sessionID: string,
    requestID: string,
    decision: 'once' | 'always' | 'reject'
  ): Promise<void> {
    const client = await this.connection.connect()
    await client.permission.reply({ sessionID, requestID, decision })
  }
}

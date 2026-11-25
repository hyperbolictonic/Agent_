import { OpenCode } from '@opencode/client'
import { Service } from '@opencode/client/service'
import type { ServerStatus } from '../../../shared/types'

/** The generated OpenCode client type shared by the adapters. */
export type Client = ReturnType<typeof OpenCode.make>

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Discover or start the service and hold one authenticated client. */
export class OpenCodeConnection {
  private client: Client | null = null
  private url: string | undefined

  async connect(): Promise<Client> {
    if (this.client) return this.client
    const endpoint = (await Service.discover()) ?? (await Service.ensure())
    if (!endpoint) throw new Error('No OpenCode service is available')
    this.url = endpoint.url
    this.client = OpenCode.make({
      baseUrl: endpoint.url,
      headers: Service.headers(endpoint)
    })
    return this.client
  }

  async status(): Promise<ServerStatus> {
    try {
      const client = await this.connect()
      const info = await client.server.info()
      return { status: 'connected', url: this.url, version: info.version }
    } catch (error) {
      return { status: 'disconnected', error: messageOf(error) }
    }
  }
}

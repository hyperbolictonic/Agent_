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
  private endpointInfo: { url: string; headers: Record<string, string> } | null = null

  async connect(): Promise<Client> {
    if (this.client) return this.client
    const service = (await Service.discover()) ?? (await Service.ensure())
    if (!service) throw new Error('No OpenCode service is available')
    const headers = Service.headers(service) ?? {}
    this.url = service.url
    this.endpointInfo = { url: service.url, headers }
    this.client = OpenCode.make({
      baseUrl: service.url,
      headers
    })
    return this.client
  }

  /** The service URL and handshake headers, for a second connection such as client MCP. */
  async endpoint(): Promise<{ url: string; headers: Record<string, string> }> {
    await this.connect()
    if (!this.endpointInfo) throw new Error('No OpenCode service is available')
    return this.endpointInfo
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

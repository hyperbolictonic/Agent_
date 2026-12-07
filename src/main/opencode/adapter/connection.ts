import { OpenCode } from '@opencode/client'
import { Service, type Endpoint } from '@opencode/client/service'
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

  constructor(private readonly serviceEnv?: () => Promise<Record<string, string>>) {}

  async connect(): Promise<Client> {
    if (this.client) return this.client
    const env = (await this.serviceEnv?.()) ?? {}
    const service = Object.keys(env).length > 0 ? await this.startWithEnv(env) : await this.start()
    const headers = Service.headers(service) ?? {}
    this.url = service.url
    this.endpointInfo = { url: service.url, headers }
    this.client = OpenCode.make({
      baseUrl: service.url,
      headers
    })
    return this.client
  }

  /** Drop the cached client and reconnect so a new credential set is applied. */
  async restart(): Promise<void> {
    this.client = null
    this.url = undefined
    this.endpointInfo = null
    await this.connect()
  }

  /** Env is fixed at spawn, so an existing service is stopped before re-ensuring. */
  private async startWithEnv(env: Record<string, string>): Promise<Endpoint> {
    console.log('[opencode] restarting the service to apply MCP credentials')
    await Service.stop()
    return Service.ensure({ env })
  }

  /** Start a service with the inherited environment only. */
  private async start(): Promise<Endpoint> {
    return (await Service.discover()) ?? (await Service.ensure())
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

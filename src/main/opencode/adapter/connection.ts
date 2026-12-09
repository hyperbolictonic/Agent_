import { OpenCode } from '@opencode/client'
import { Service, type Endpoint } from '@opencode/client/service'
import type { ServerStatus } from '../../../shared/types'

/** The generated OpenCode client type shared by the adapters. */
export type Client = ReturnType<typeof OpenCode.make>

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Discover or start the service and hold one authenticated client.
 *
 * The registered service is shared with every other OpenCode process on the
 * machine, including the desktop app. A registered service is therefore only
 * ever reused, never stopped: `Service.stop()` signals whichever pid the
 * registration names, so stopping a service this app did not start kills
 * someone else's session. Credentials are applied only to a service this app
 * starts itself, which happens when nothing is registered.
 */
export class OpenCodeConnection {
  private client: Client | null = null
  private url: string | undefined
  private endpointInfo: { url: string; headers: Record<string, string> } | null = null
  /** True once this app has started the registered service, so only then may it stop it. */
  private ownsService = false

  constructor(private readonly serviceEnv?: () => Promise<Record<string, string>>) {}

  async connect(): Promise<Client> {
    if (this.client) return this.client
    const env = (await this.serviceEnv?.()) ?? {}
    const service = await this.resolve(env)
    const headers = Service.headers(service) ?? {}
    this.url = service.url
    this.endpointInfo = { url: service.url, headers }
    this.client = OpenCode.make({
      baseUrl: service.url,
      headers
    })
    return this.client
  }

  /**
   * Reuse the registered service when one is healthy, otherwise start one with
   * the credential environment. Starting is the only moment env can be applied,
   * because a service inherits its environment at spawn.
   */
  private async resolve(env: Record<string, string>): Promise<Endpoint> {
    const existing = await Service.discover()
    if (existing) return existing
    this.ownsService = true
    return Service.ensure({ env })
  }

  /** Drop the cached client so a new connection picks up the current service. */
  async restart(): Promise<void> {
    // A service this app started is ours to replace; a shared one is not.
    if (this.ownsService) await Service.stop()
    else console.warn('[opencode] the running service was started elsewhere, so its credentials are unchanged')
    this.client = null
    this.url = undefined
    this.endpointInfo = null
    await this.connect()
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

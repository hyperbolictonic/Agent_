import { requirePreset } from '../../../shared/mcp-presets'
import type { CredentialStore, SecretCipher } from '../../credentials/store'
import type { SettingsService } from '../../settings'
import { McpBroker, type BrokerServer } from './broker'
import { RefreshTokenStore } from './refresh-store'
import { TokenCache } from './token-cache'

/** The preset whose servers the broker fronts. */
export const GOOGLE_PRESET_ID = 'google-workspace'

/** The stored credential holding this preset's client id and, if given, secret. */
export const GOOGLE_CREDENTIAL_ID = 'google-workspace'

/**
 * The proxy routes for one preset: every server that authenticates gets a path,
 * and the upstream and scopes come from the preset rather than being copied.
 */
export function brokerRoutes(presetId: string = GOOGLE_PRESET_ID): BrokerServer[] {
  return requirePreset(presetId)
    .servers.filter((server) => server.oauth && server.url)
    .map((server) => ({
      name: server.name,
      path: `/google/${server.name}`,
      upstream: server.url as string,
      scopes: server.oauth?.scope ?? []
    }))
}

/** Whether a server is authorised, and when its access token stops working. */
export interface BrokerStatus {
  /** True when a refresh token is held, so the route can recover on its own. */
  authorised: boolean
  /** Expiry of the access token in memory, or null when there is none. */
  expiresAt: number | null
}

/** Everything the broker needs, injected so it runs without Electron in a test. */
export interface BrokerServiceDeps {
  settings: SettingsService
  credentials: CredentialStore
  cipher: SecretCipher
  /** Where refresh tokens live between runs. */
  refreshFile: string
  /** Opens a consent page; injected so the service needs no Electron import. */
  open: (url: string) => Promise<void>
  /** Fixed proxy port, or 0 for an ephemeral one. */
  port?: number
}

/**
 * When to use: run the token broker inside the app, so a Google sign-in happens
 * through the keychain rather than a shell command. The access token stays in
 * memory and the refresh token goes through `cipher`, so nothing plaintext is
 * written; the proxy then injects the bearer for OpenCode.
 */
export class McpBrokerService {
  private readonly refresh: RefreshTokenStore
  private readonly cache = new TokenCache()
  private broker: McpBroker | null = null
  private listening: Promise<number> | null = null

  constructor(private readonly deps: BrokerServiceDeps) {
    this.refresh = new RefreshTokenStore(deps.refreshFile, deps.cipher)
  }

  /** Listen once; later calls reuse the port already chosen. */
  async start(): Promise<number> {
    if (!this.listening) {
      const broker = new McpBroker(brokerRoutes(), {
        clientId: () => this.clientId(),
        clientSecret: () => this.clientSecret(),
        refresh: this.refresh,
        cache: this.cache,
        open: this.deps.open,
        ...(this.deps.port === undefined ? {} : { port: this.deps.port })
      })
      this.listening = broker.start().then((port) => {
        this.broker = broker
        return port
      })
    }
    return this.listening
  }

  async stop(): Promise<void> {
    const broker = this.broker
    this.broker = null
    this.listening = null
    if (broker) await broker.stop()
  }

  /** The proxy URL for a server, once listening. */
  urlFor(name: string): string | null {
    return this.broker?.urlFor(name) ?? null
  }

  /** Run consent for one server, keeping the refresh token it returns. */
  async authorize(name: string): Promise<void> {
    await this.start()
    const broker = this.broker
    if (!broker) throw new Error('The MCP broker did not start')
    await broker.authorize(name)
  }

  async status(name: string): Promise<BrokerStatus> {
    const tokens = this.cache.get(name)
    return {
      authorised: await this.refresh.has(name),
      expiresAt: tokens ? tokens.expiresAt : null
    }
  }

  /** The client id the user stored; the preset ships none. */
  private async clientId(): Promise<string> {
    const { mcpServers } = await this.deps.settings.read()
    const stored = mcpServers.find((server) => server.oauth?.clientId)?.oauth?.clientId
    if (!stored) {
      throw new Error('No Google client ID is stored; add one in Settings, then sign in again')
    }
    return stored
  }

  /**
   * The optional secret, from the keychain. Absent is not an error: whether a
   * provider demands one is only known when its token endpoint answers.
   */
  private async clientSecret(): Promise<string | null> {
    try {
      return (await this.deps.credentials.secret(GOOGLE_CREDENTIAL_ID)).secret
    } catch {
      return null
    }
  }
}

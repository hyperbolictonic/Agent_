import { requirePreset } from '../../../shared/mcp-presets'
import type { CredentialStore, SecretCipher } from '../../credentials/store'
import type { SettingsService } from '../../settings'
import { McpBroker, type BrokerServer } from './broker'
import type { BrokeredRoute } from '../materialize'
import { loadProxyKey } from './proxy-key'
import { RefreshTokenStore } from './refresh-store'
import { TokenCache } from './token-cache'

/** The preset whose servers the broker fronts. */
export const GOOGLE_PRESET_ID = 'google-workspace'

/** The stored credential holding this preset's client id and, if given, secret. */
export const GOOGLE_CREDENTIAL_ID = 'google-workspace'

/**
 * The proxy port written into every workspace config. It must be stable across
 * restarts: the URL in those files is how OpenCode reaches the broker, and a
 * new port each launch would leave every config pointing at nothing.
 */
export const BROKER_PROXY_PORT = 19879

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

/**
 * When to use: take the secret for the client in use, refusing one saved for a
 * different client, since that pair fails as invalid_client and names nothing.
 */
export function secretForClient(
  stored: { clientId: string; secret: string },
  currentClientId: string
): string {
  if (stored.clientId !== currentClientId) {
    throw new Error(
      'The stored client secret belongs to a different OAuth client (' +
        `${stored.clientId.slice(0, 24)}…). Re-enter the secret for the current client in ` +
        'Settings → MCP → Google Workspace.'
    )
  }
  return stored.secret
}

/**
 * When to use: after a brokered server is authorised, keep the app running in the
 * tray. Closing the window would otherwise stop the proxy and every tool call with
 * it, and that failure looks like the provider going down.
 */
export async function ensureTray(
  settings: Pick<SettingsService, 'read' | 'setPreference'>
): Promise<void> {
  const current = await settings.read()
  if (current.keepRunningInTray) return
  await settings.setPreference({ keepRunningInTray: true })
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
  /** Where the proxy's caller key lives, so it survives a restart. */
  keyFile: string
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
      this.listening = (async () => {
        const key = await loadProxyKey(this.deps.keyFile)
        const broker = new McpBroker(brokerRoutes(), {
          key,
          clientId: () => this.clientId(),
          clientSecret: () => this.clientSecret(),
          refresh: this.refresh,
          cache: this.cache,
          open: this.deps.open,
          // Read per sign-in: the stored callback can change without a restart.
          callback: () => this.callback(),
          ...(this.deps.port === undefined ? {} : { port: this.deps.port })
        })
        const port = await broker.start()
        this.broker = broker
        return port
      })()
    }
    return this.listening
  }

  /**
   * The redirect the provider will match. A Web client matches the registered
   * URI exactly, so the port and host come from the stored server; a Desktop
   * client registers nothing and the listener stays ephemeral.
   */
  private async callback(): Promise<{ port?: number; host?: string }> {
    const { mcpServers } = await this.deps.settings.read()
    const oauth = mcpServers.find((server) => server.oauth?.callbackPort)?.oauth
    if (!oauth?.callbackPort) return {}
    let host: string | undefined
    try {
      host = oauth.redirectUri ? new URL(oauth.redirectUri).hostname : undefined
    } catch {
      host = undefined
    }
    return { port: oauth.callbackPort, ...(host ? { host } : {}) }
  }

  async stop(): Promise<void> {
    const broker = this.broker
    this.broker = null
    this.listening = null
    if (broker) await broker.stop()
  }

  /** The proxy URL and caller key a workspace config needs for a server. */
  routeFor(name: string): BrokeredRoute | null {
    return this.broker?.routeFor(name) ?? null
  }

  /** Run consent for one server, keeping the refresh token it returns. */
  async authorize(name: string): Promise<void> {
    await this.start()
    const broker = this.broker
    if (!broker) throw new Error('The MCP broker did not start')
    await broker.authorize(name)
    await ensureTray(this.deps.settings)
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
   * provider demands one is only known when its token endpoint answers. A secret
   * saved for a *different* client is an error, because sending one pair's secret
   * with another pair's id fails as invalid_client and says nothing useful.
   */
  private async clientSecret(): Promise<string | null> {
    let stored: { clientId: string; secret: string }
    try {
      stored = await this.deps.credentials.secret(GOOGLE_CREDENTIAL_ID)
    } catch {
      return null
    }
    const current = await this.clientId()
    return secretForClient(stored, current)
  }
}

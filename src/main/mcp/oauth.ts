import type { McpServerConfig } from '../../shared/mcp'
import { MCP_PRESETS } from '../../shared/mcp-presets'
import { credentialEnvNames, type EnvRequirement, type McpOAuthConfig } from '../../shared/oauth'
import type { CredentialStore } from '../credentials/store'

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * The env names a static server reads: explicit names, else the credential's
 * names, else AGENT_MCP_<SERVER>_CLIENT_ID/_CLIENT_SECRET.
 */
export function credentialEnvFor(
  serverName: string,
  oauth: McpOAuthConfig
): { clientIdEnv: string; clientSecretEnv: string } {
  const credential = oauth.credentialID ? credentialEnvNames(oauth.credentialID) : undefined
  const slug = serverName.toUpperCase().replace(/[^A-Z0-9]/g, '_')
  return {
    clientIdEnv: oauth.clientIdEnv ?? credential?.clientIdEnv ?? `AGENT_MCP_${slug}_CLIENT_ID`,
    clientSecretEnv:
      oauth.clientSecretEnv ?? credential?.clientSecretEnv ?? `AGENT_MCP_${slug}_CLIENT_SECRET`
  }
}

/** The OpenCode `oauth` block for one server, or undefined to omit it. */
export function oauthBlock(
  serverName: string,
  oauth: McpOAuthConfig | undefined
): Record<string, unknown> | false | undefined {
  if (!oauth) return undefined
  if (oauth.mode === 'none') return false
  if (oauth.mode === 'dynamic') return undefined

  const extra = {
    ...(oauth.scope && oauth.scope.length > 0 ? { scope: oauth.scope.join(' ') } : {}),
    ...(oauth.callbackPort !== undefined ? { callback_port: oauth.callbackPort } : {}),
    ...(oauth.redirectUri ? { redirect_uri: oauth.redirectUri } : {}),
    ...(oauth.authServerMetadataUrl
      ? { auth_server_metadata_url: oauth.authServerMetadataUrl }
      : {})
  }
  // A public client needs only its ID, and the ID goes in literally: OpenCode
  // reads config, not the app's environment, so a {env:} reference is ignored.
  if (oauth.clientId) return { client_id: oauth.clientId, ...extra }

  const env = credentialEnvFor(serverName, oauth)
  return {
    client_id: `{env:${env.clientIdEnv}}`,
    client_secret: `{env:${env.clientSecretEnv}}`,
    ...extra
  }
}

/** Static servers whose env vars the UI should report on. */
export function envRequirements(
  servers: Pick<McpServerConfig, 'name' | 'oauth'>[],
  stored: ReadonlySet<string>,
  env: NodeJS.ProcessEnv = process.env
): EnvRequirement[] {
  const requirements: EnvRequirement[] = []
  for (const server of servers) {
    const oauth = server.oauth
    if (oauth?.mode !== 'static') continue
    const names = credentialEnvFor(server.name, oauth)
    const fromEnv = Boolean(env[names.clientIdEnv]) && Boolean(env[names.clientSecretEnv])
    const fromStored = Boolean(oauth.credentialID && stored.has(oauth.credentialID))
    requirements.push({
      name: server.name,
      ...names,
      clientIdSet: Boolean(env[names.clientIdEnv]) || fromStored,
      clientSecretSet: Boolean(env[names.clientSecretEnv]) || fromStored,
      source: fromEnv ? 'env' : fromStored ? 'stored' : 'missing'
    })
  }
  return requirements
}

/** Requirements for a preset's servers, resolved before the preset is applied. */
export function presetEnvRequirements(
  presetID: string,
  stored: ReadonlySet<string>,
  env: NodeJS.ProcessEnv = process.env
): EnvRequirement[] {
  const preset = MCP_PRESETS.find((item) => item.id === presetID)
  if (!preset) throw new Error(`Unknown MCP preset "${presetID}"`)
  return envRequirements(preset.servers, stored, env)
}

/**
 * Env vars to add to the service process: a stored credential fills only the
 * names no environment variable already provides. A missing or unreadable
 * credential is reported and skipped, never guessed.
 */
export async function oauthServiceEnv(
  servers: McpServerConfig[],
  store: Pick<CredentialStore, 'secret'>,
  env: NodeJS.ProcessEnv = process.env
): Promise<Record<string, string>> {
  const serviceEnv: Record<string, string> = {}
  for (const server of servers) {
    const oauth = server.oauth
    if (oauth?.mode !== 'static' || !oauth.credentialID) continue
    const names = credentialEnvFor(server.name, oauth)
    const needId = !env[names.clientIdEnv]
    const needSecret = !env[names.clientSecretEnv]
    if (!needId && !needSecret) continue
    try {
      const secret = await store.secret(oauth.credentialID)
      if (needId) serviceEnv[names.clientIdEnv] = secret.clientId
      if (needSecret) serviceEnv[names.clientSecretEnv] = secret.secret
    } catch (error) {
      console.warn(
        `[mcp] credential "${oauth.credentialID}" for "${server.name}" is unavailable: ${messageOf(error)}`
      )
    }
  }
  return serviceEnv
}

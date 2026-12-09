import { z } from 'zod'

/** How one remote server authenticates. */
export type OAuthMode = 'static' | 'dynamic' | 'none'

/** How one remote server authenticates. */
export interface McpOAuthConfig {
  mode: OAuthMode
  /**
   * The public client ID, written literally into the config. OpenCode does not
   * interpolate `{env:}` in an `oauth` block, so a reference never reaches it.
   */
  clientId?: string
  /** Env names; defaults below. Explicit names win. */
  clientIdEnv?: string
  clientSecretEnv?: string
  /** Stored credential used when the env vars are absent. */
  credentialID?: string
  scope?: string[]
  callbackPort?: number
  redirectUri?: string
  authServerMetadataUrl?: string
}

/** A credential the app stores; the secret itself never lives here. */
export interface CredentialProfile {
  id: string
  provider: 'google'
  label: string
  source: 'local' | 'managed' // managed reserved for the companion server
  clientId: string
  hasSecret: boolean
  /** False when only in memory (no OS keychain). */
  persisted: boolean
}

/** Where a static server's env vars come from right now. */
export type EnvSource = 'env' | 'stored' | 'missing'

/** Which env vars a static server needs, and whether each resolves. */
export interface EnvRequirement {
  name: string
  clientIdEnv: string
  clientSecretEnv: string
  clientIdSet: boolean
  clientSecretSet: boolean
  source: EnvSource
}

/** Env names for a credential id. */
export function credentialEnvNames(id: string): { clientIdEnv: string; clientSecretEnv: string } {
  const slug = id.toUpperCase().replace(/[^A-Z0-9]/g, '_')
  return {
    clientIdEnv: `AGENT_MCP_${slug}_CLIENT_ID`,
    clientSecretEnv: `AGENT_MCP_${slug}_CLIENT_SECRET`
  }
}

/** Validate the OAuth block a stored server config may carry. */
export const oauthSchema = z.object({
  mode: z.enum(['static', 'dynamic', 'none']),
  clientId: z.string().min(1).optional(),
  clientIdEnv: z.string().min(1).optional(),
  clientSecretEnv: z.string().min(1).optional(),
  credentialID: z.string().min(1).optional(),
  scope: z.array(z.string().min(1)).optional(),
  callbackPort: z.number().int().min(1).max(65535).optional(),
  redirectUri: z.string().min(1).optional(),
  authServerMetadataUrl: z.string().min(1).optional()
})

/** Validate a credential save; an id replaces an existing profile. */
export const saveCredentialSchema = z.object({
  id: z.string().min(1).optional(),
  provider: z.literal('google'),
  label: z.string().min(1),
  clientId: z.string().min(1),
  secret: z.string().min(1)
})

/** Validate removing a stored credential. */
export const removeCredentialSchema = z.object({
  id: z.string().min(1)
})

/** Inferred input for saving a credential. */
export type SaveCredentialInput = z.infer<typeof saveCredentialSchema>

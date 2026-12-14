import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { splitCommand, type McpOpenCodeServer, type McpServerConfig } from '../../shared/mcp'
import { oauthBlock } from './oauth'

/** A brokered server as the config needs it: the proxy URL and its caller key. */
export interface BrokeredRoute {
  url: string
  headers?: Record<string, string>
}

/** Resolves a server name to its proxy route; null when it is not brokered. */
export type BrokeredResolve = (name: string) => BrokeredRoute | null

/** The OpenCode `oauth` value an entry may carry. */
type OAuthEntry = Record<string, unknown> | false

/** A server entry as OpenCode's config schema accepts it. */
type ServerEntry =
  | {
      type: 'local'
      command: string[]
      disabled?: true
      environment?: Record<string, string>
    }
  | {
      type: 'remote'
      url: string
      disabled?: true
      oauth?: OAuthEntry
      headers?: Record<string, string>
    }

/** A parsed config object; keys this app does not know are carried through. */
type Config = Record<string, unknown>

function isObject(value: unknown): value is Config {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Parse the file, falling back to an empty config when it is not valid JSON. */
function readConfig(text: string): Config {
  if (!text.trim()) return {}
  try {
    const parsed: unknown = JSON.parse(text)
    return isObject(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

/** The remote fields a server supplies: headers and its OAuth block. */
function remoteExtras(server: McpServerConfig): {
  headers?: Record<string, string>
  oauth?: OAuthEntry
} {
  const block = oauthBlock(server.name, server.oauth)
  return {
    ...(server.headers && Object.keys(server.headers).length > 0
      ? { headers: server.headers }
      : {}),
    ...(block === undefined ? {} : { oauth: block })
  }
}

/** One app-owned server as OpenCode expects it; null when it cannot be written. */
function toEntry(
  server: McpServerConfig,
  brokered?: BrokeredResolve
): ServerEntry | null {
  if (server.transport === 'remote') {
    // A brokered server is reached through the app's proxy, which injects the
    // bearer. `oauth: false` is what stops OpenCode running its own flow, which
    // cannot work here: it holds the callback port and has no static client.
    const proxy = brokered?.(server.name) ?? null
    if (proxy)
      return {
        type: 'remote',
        url: proxy.url,
        oauth: false,
        ...(proxy.headers ? { headers: proxy.headers } : {})
      }
    if (!server.url) return null
    return { type: 'remote', url: server.url, ...remoteExtras(server) }
  }
  const command = splitCommand(server.command ?? '')
  if (command.length === 0) return null
  return {
    type: 'local',
    command,
    ...(server.environment && Object.keys(server.environment).length > 0
      ? { environment: server.environment }
      : {})
  }
}

/** The oauth/headers an override keeps from the entry it replaces. */
function preservedExtras(prior: unknown): {
  oauth?: OAuthEntry
  headers?: Record<string, string>
} {
  if (!isObject(prior)) return {}
  return {
    ...(prior.oauth === undefined ? {} : { oauth: prior.oauth as OAuthEntry }),
    ...(isObject(prior.headers) ? { headers: prior.headers as Record<string, string> } : {})
  }
}

/** One disabled OpenCode server as a full override entry; null when unusable. */
function toOverride(server: McpOpenCodeServer, prior: unknown): ServerEntry | null {
  if (server.transport === 'remote') {
    if (!server.url) return null
    return { type: 'remote', url: server.url, disabled: true, ...preservedExtras(prior) }
  }
  if (!server.command?.length) return null
  return {
    type: 'local',
    command: server.command,
    disabled: true,
    ...(server.environment && Object.keys(server.environment).length > 0
      ? { environment: server.environment }
      : {})
  }
}

/** Replace the names this app manages in `mcp.servers`, leaving the rest untouched. */
function mergeServers(
  config: Config,
  servers: McpServerConfig[],
  overrides: McpOpenCodeServer[],
  brokered?: BrokeredResolve
): Config {
  const existingMcp = isObject(config.mcp) ? config.mcp : {}
  const existingServers = isObject(existingMcp.servers) ? { ...existingMcp.servers } : {}
  const priorServers = { ...existingServers }

  const managed = new Set([
    ...servers.map((server) => server.name),
    ...overrides.map((server) => server.name)
  ])
  // A `disabled: true` entry in a workspace is an override this app wrote;
  // once the server is re-enabled it is no longer passed, so drop it here.
  for (const [name, entry] of Object.entries(existingServers)) {
    if (isObject(entry) && entry.disabled === true) managed.add(name)
  }
  for (const name of managed) delete existingServers[name]

  for (const server of servers) {
    if (!server.enabled) continue
    const entry = toEntry(server, brokered)
    if (entry) existingServers[server.name] = entry
  }
  for (const server of overrides) {
    const entry = toOverride(server, priorServers[server.name])
    if (entry) existingServers[server.name] = entry
  }

  if (!isObject(config.mcp) && Object.keys(existingServers).length === 0) return config
  return { ...config, mcp: { ...existingMcp, servers: existingServers } }
}

/**
 * Write the app's enabled MCP servers, and a `disabled` override per discovered
 * server the app turned off, into one workspace's `.opencode/opencode.json`.
 */
export async function writeMcpConfig(
  directory: string,
  servers: McpServerConfig[],
  overrides: McpOpenCodeServer[] = [],
  brokered?: BrokeredResolve
): Promise<void> {
  const folder = join(directory, '.opencode')
  const file = join(folder, 'opencode.json')
  await mkdir(folder, { recursive: true })
  const config = readConfig(existsSync(file) ? await readFile(file, 'utf8') : '')
  const next = mergeServers(config, servers, overrides, brokered)
  await writeFile(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
}

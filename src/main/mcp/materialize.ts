import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { splitCommand, type McpOpenCodeServer, type McpServerConfig } from '../../shared/mcp'

/** A server entry as OpenCode's config schema accepts it. */
type ServerEntry =
  | {
      type: 'local'
      command: string[]
      disabled?: true
      environment?: Record<string, string>
    }
  | { type: 'remote'; url: string; disabled?: true }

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

/** One app-owned server as OpenCode expects it; null when it cannot be written. */
function toEntry(server: McpServerConfig): ServerEntry | null {
  if (server.transport === 'remote') {
    return server.url ? { type: 'remote', url: server.url } : null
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

/** One disabled OpenCode server as a full override entry; null when unusable. */
function toOverride(server: McpOpenCodeServer): ServerEntry | null {
  if (server.transport === 'remote') {
    return server.url ? { type: 'remote', url: server.url, disabled: true } : null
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
  overrides: McpOpenCodeServer[]
): Config {
  const existingMcp = isObject(config.mcp) ? config.mcp : {}
  const existingServers = isObject(existingMcp.servers) ? { ...existingMcp.servers } : {}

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
    const entry = toEntry(server)
    if (entry) existingServers[server.name] = entry
  }
  for (const server of overrides) {
    const entry = toOverride(server)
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
  overrides: McpOpenCodeServer[] = []
): Promise<void> {
  const folder = join(directory, '.opencode')
  const file = join(folder, 'opencode.json')
  await mkdir(folder, { recursive: true })
  const config = readConfig(existsSync(file) ? await readFile(file, 'utf8') : '')
  const next = mergeServers(config, servers, overrides)
  await writeFile(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
}

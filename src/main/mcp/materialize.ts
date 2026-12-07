import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { splitCommand, type McpServerConfig } from '../../shared/mcp'

/** A server entry as OpenCode's config schema accepts it. */
type ServerEntry =
  | { type: 'local'; command: string[]; environment?: Record<string, string> }
  | { type: 'remote'; url: string }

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

/** Replace the app's servers in `mcp.servers`, leaving other keys untouched. */
function mergeServers(config: Config, servers: McpServerConfig[]): Config {
  const existingMcp = isObject(config.mcp) ? config.mcp : {}
  const existingServers = isObject(existingMcp.servers) ? { ...existingMcp.servers } : {}

  for (const server of servers) delete existingServers[server.name]
  for (const server of servers) {
    if (!server.enabled) continue
    const entry = toEntry(server)
    if (entry) existingServers[server.name] = entry
  }

  if (!isObject(config.mcp) && Object.keys(existingServers).length === 0) return config
  return { ...config, mcp: { ...existingMcp, servers: existingServers } }
}

/**
 * Write the app's enabled MCP servers into one workspace's
 * `.opencode/opencode.json`, merging over whatever the workspace already has.
 */
export async function writeMcpConfig(directory: string, servers: McpServerConfig[]): Promise<void> {
  const folder = join(directory, '.opencode')
  const file = join(folder, 'opencode.json')
  await mkdir(folder, { recursive: true })
  const config = readConfig(existsSync(file) ? await readFile(file, 'utf8') : '')
  const next = mergeServers(config, servers)
  await writeFile(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
}

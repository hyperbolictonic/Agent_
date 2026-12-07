import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { McpOpenCodeServer } from '../../shared/mcp'

/** A parsed JSON object; unknown keys are simply ignored. */
type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The record of server entries, accepting `mcp.servers` and the legacy `mcp` shape. */
function serverRecord(config: JsonObject): JsonObject {
  const mcp = isObject(config.mcp) ? config.mcp : {}
  if (isObject(mcp.servers)) return mcp.servers
  const values = Object.values(mcp)
  if (values.length > 0 && values.every((value) => isObject(value) && 'type' in value)) return mcp
  return {}
}

/** An argv followed by OpenCode, or null when the entry is not a usable command. */
function readCommand(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0) return null
  if (!value.every((part) => typeof part === 'string')) return null
  return value
}

/** The environment an entry carries, dropping values that are not strings. */
function readEnvironment(value: unknown): Record<string, string> | undefined {
  if (!isObject(value)) return undefined
  const entries = Object.entries(value).filter((entry): entry is [string, string] => {
    return typeof entry[1] === 'string'
  })
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

/** One entry as the app lists it, or null when it is disabled or malformed. */
function toServer(name: string, raw: unknown): Omit<McpOpenCodeServer, 'disabled'> | null {
  if (!isObject(raw) || raw.disabled === true) return null
  const title = typeof raw.title === 'string' && raw.title.trim() ? { title: raw.title } : {}
  const environment = readEnvironment(raw.environment)
  const extra = { ...title, ...(environment ? { environment } : {}) }

  if (raw.type === 'local') {
    const command = readCommand(raw.command)
    return command ? { name, transport: 'local', command, ...extra } : null
  }
  if (raw.type === 'remote') {
    const url = typeof raw.url === 'string' ? raw.url.trim() : ''
    return url ? { name, transport: 'remote', url, ...extra } : null
  }
  return null
}

/** Read OpenCode's installed servers from a config file's text, sorted by name. */
export function parseOpenCodeServers(text: string): Omit<McpOpenCodeServer, 'disabled'>[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return []
  }
  if (!isObject(parsed)) return []
  return Object.entries(serverRecord(parsed))
    .map(([name, raw]) => toServer(name, raw))
    .filter((server): server is Omit<McpOpenCodeServer, 'disabled'> => server !== null)
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * When to use: the Settings tab lists servers the user installed in OpenCode's
 * global config, so it can offer an app-level disable for one.
 */
export async function discoverOpenCodeServers(
  directory: string,
  disabled: string[]
): Promise<McpOpenCodeServer[]> {
  let text: string
  try {
    text = await readFile(join(directory, 'opencode.json'), 'utf8')
  } catch {
    return []
  }
  return parseOpenCodeServers(text).map((server) => ({
    ...server,
    disabled: disabled.includes(server.name)
  }))
}

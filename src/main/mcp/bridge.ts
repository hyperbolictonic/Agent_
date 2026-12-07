import type { ClientMcpTool } from '@opencode/client/mcp'
import type { McpServerConfig, McpTransport } from '../../shared/mcp'
import { DirectoryBridge } from '../opencode/adapter/directory-bridge'
import type { OpenCodePort } from '../opencode/port'
import type { SettingsService } from '../settings'
import { text } from '../tools/bridge-format'

/** One MCP server as the lookup tool reports it. */
export interface McpLookupRow {
  name: string
  title?: string
  transport: McpTransport
}

/**
 * When to use: an agent asks which MCP servers it can reach. Only enabled
 * servers are written into the workspace config, so the answer is the same
 * set this app is materializing.
 */
export function enabledMcpRows(servers: McpServerConfig[]): McpLookupRow[] {
  return servers
    .filter((server) => server.enabled)
    .map((server) => ({
      name: server.name,
      ...(server.title ? { title: server.title } : {}),
      transport: server.transport
    }))
}

/** Schema of `list`: the tool takes no arguments. */
const LIST_INPUT = { type: 'object', properties: {} }

/**
 * Exposes a read-only MCP lookup to OpenCode beside the Toolbox and schedule
 * bridges, so an agent can discover its servers instead of guessing a name.
 */
export class McpBridge extends DirectoryBridge {
  constructor(
    private readonly settings: Pick<SettingsService, 'read'>,
    port: OpenCodePort
  ) {
    super('mcp', port, () => this.listTools())
  }

  /** The one tool: list the servers enabled for this agent now. */
  private listTools(): ClientMcpTool[] {
    return [
      {
        name: 'list',
        description:
          'List the MCP servers enabled for this agent. Check here before assuming a service is available.',
        inputSchema: LIST_INPUT,
        handler: async () => {
          const { mcpServers } = await this.settings.read()
          return text(enabledMcpRows(mcpServers))
        }
      }
    ]
  }
}

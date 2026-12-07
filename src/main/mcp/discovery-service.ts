import type { McpOpenCodeServer } from '../../shared/mcp'
import type { SettingsService } from '../settings'
import { discoverOpenCodeServers } from './discovery'

/**
 * When to use: the Settings tab asks which MCP servers OpenCode already has
 * installed, and which of them the app is currently overriding off.
 */
export class McpDiscovery {
  constructor(
    private readonly settings: Pick<SettingsService, 'read'>,
    private readonly configDirectory: string
  ) {}

  /** Every OpenCode-installed server, marked with the app's disable choice. */
  async list(): Promise<McpOpenCodeServer[]> {
    const { mcpDisabled } = await this.settings.read()
    return discoverOpenCodeServers(this.configDirectory, mcpDisabled)
  }
}

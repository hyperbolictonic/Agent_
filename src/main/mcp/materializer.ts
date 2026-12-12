import type { McpOpenCodeServer, McpServerConfig } from '../../shared/mcp'
import type { BotRegistry } from '../bots/registry'
import type { ChatRegistry } from '../chats/registry'
import type { ProjectRegistry } from '../projects/registry'
import type { SettingsService } from '../settings'
import type { McpDiscovery } from './discovery-service'
import { writeMcpConfig } from './materialize'

/**
 * When to use: after enabling, adding or applying an MCP server, or at startup,
 * to write the app's servers and its disable overrides into every workspace.
 */
export class McpMaterializer {
  /** Resolves a brokered server to its proxy URL; null when it is not brokered. */
  private brokered: (name: string) => string | null = () => null

  constructor(
    private readonly deps: {
      settings: Pick<SettingsService, 'read'>
      bots: Pick<BotRegistry, 'list'>
      chats: Pick<ChatRegistry, 'list'>
      projects: Pick<ProjectRegistry, 'list'>
      discovery: Pick<McpDiscovery, 'list'>
    }
  ) {}

  /**
   * When to use: point brokered servers at the proxy instead of their upstream, so
   * OpenCode never performs the OAuth the app now owns. Set once the broker is
   * listening, because the URL carries the port it actually bound.
   */
  useBroker(resolve: (name: string) => string | null): void {
    this.brokered = resolve
  }

  /** Materialize a fixed set into every known workspace. */
  async apply(servers: McpServerConfig[]): Promise<void> {
    const overrides = await this.overrides()
    for (const directory of await this.directories()) {
      try {
        await writeMcpConfig(directory, servers, overrides, this.brokered)
      } catch (error) {
        // One unwritable workspace must not stop the others from updating.
        console.error(`[mcp] could not write ${directory}/.opencode/opencode.json`, error)
      }
    }
  }

  /** Read settings and apply the current set to every workspace. */
  async reconcile(): Promise<void> {
    const settings = await this.deps.settings.read()
    await this.apply(settings.mcpServers)
  }

  /** Read settings and apply to one workspace directory (used after create). */
  async applyTo(directory: string): Promise<void> {
    const settings = await this.deps.settings.read()
    await writeMcpConfig(directory, settings.mcpServers, await this.overrides(), this.brokered)
  }

  /** The discovered servers the app disables through a workspace override. */
  private async overrides(): Promise<McpOpenCodeServer[]> {
    return (await this.deps.discovery.list()).filter((server) => server.disabled)
  }

  /** Every distinct workspace the app knows about. */
  private async directories(): Promise<string[]> {
    const [bots, chats, projects] = await Promise.all([
      this.deps.bots.list(),
      this.deps.chats.list(),
      this.deps.projects.list()
    ])
    const directories = new Set<string>()
    for (const bot of bots) if (bot.workspace) directories.add(bot.workspace)
    for (const chat of chats) if (chat.workspace) directories.add(chat.workspace)
    for (const project of projects) if (project.folder) directories.add(project.folder)
    return [...directories]
  }
}

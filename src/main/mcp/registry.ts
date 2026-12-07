import type { McpPreset, McpServerConfig } from '../../shared/mcp'
import type { AddMcpServerInput } from '../../shared/mcp-settings'
import type { Settings } from '../../shared/settings'
import type { SettingsService } from '../settings'

/**
 * When to use: enable, add or apply a preset for an app-owned MCP server. Reads
 * and writes the settings store through SettingsService; does not own a store.
 * The optional `onChange` hook materializes the new set into workspaces.
 */
export class McpRegistry {
  constructor(
    private readonly settings: Pick<SettingsService, 'read' | 'setPreference'>,
    private readonly onChange?: (servers: McpServerConfig[]) => Promise<void> | void
  ) {}

  /** Enable or disable one server; a name that is absent is a no-op. */
  async setEnabled(name: string, enabled: boolean): Promise<Settings> {
    const current = await this.settings.read()
    if (!current.mcpServers.some((server) => server.name === name)) return current
    const mcpServers = current.mcpServers.map((server) =>
      server.name === name ? { ...server, enabled } : server
    )
    return this.commit(await this.settings.setPreference({ mcpServers }))
  }

  /** Add a server, enabled; a duplicate name is refused. */
  async add(input: AddMcpServerInput): Promise<Settings> {
    const current = await this.settings.read()
    if (current.mcpServers.some((server) => server.name === input.name)) {
      throw new Error(`An MCP server named "${input.name}" already exists`)
    }
    const mcpServers = [...current.mcpServers, { ...input, enabled: true }]
    return this.commit(await this.settings.setPreference({ mcpServers }))
  }

  /**
   * Apply a preset: enable matching servers and append missing ones, in one
   * write. An existing server keeps its own definition — applying a preset
   * never overwrites a user's configuration, only turns it on.
   */
  async applyPreset(preset: McpPreset): Promise<Settings> {
    const current = await this.settings.read()
    const servers: McpServerConfig[] = [...current.mcpServers]
    for (const definition of preset.servers) {
      const index = servers.findIndex((server) => server.name === definition.name)
      if (index === -1) servers.push({ ...definition, enabled: true })
      else servers[index] = { ...servers[index], enabled: true }
    }
    return this.commit(await this.settings.setPreference({ mcpServers: servers }))
  }

  /** Tell the workspace materializer about a written set; its failure is not ours. */
  private async commit(settings: Settings): Promise<Settings> {
    try {
      await this.onChange?.(settings.mcpServers)
    } catch {
      // The settings write already succeeded; a workspace write may not block it.
    }
    return settings
  }
}

import type { McpPreset, McpServerConfig } from '../../shared/mcp'
import type { AddMcpServerInput, ApplyMcpPresetInput } from '../../shared/mcp-settings'
import type { Settings } from '../../shared/settings'
import type { SettingsService } from '../settings'

/** A preset server definition, before enablement is decided. */
type PresetDefinition = Omit<McpServerConfig, 'enabled'>

/** A chosen scope replaces the preset's scope, leaving the rest of its oauth block. */
function withScope(definition: PresetDefinition, scope: string[] | undefined): PresetDefinition {
  if (!scope || !definition.oauth) return definition
  return { ...definition, oauth: { ...definition.oauth, scope } }
}

/** Enable an existing server; a chosen scope is the only field overridden. */
function enableExisting(
  server: McpServerConfig,
  definition: PresetDefinition,
  scope: string[] | undefined
): McpServerConfig {
  if (!scope) return { ...server, enabled: true }
  const oauth = server.oauth ?? definition.oauth
  return { ...server, enabled: true, ...(oauth ? { oauth: { ...oauth, scope } } : {}) }
}

/**
 * When to use: enable, add or apply a preset for an app-owned MCP server, or
 * turn off one that OpenCode installed. Reads and writes the settings store
 * through SettingsService; does not own a store. The optional `onChange` hook
 * reconciles the change into every workspace.
 */
export class McpRegistry {
  constructor(
    private readonly settings: Pick<SettingsService, 'read' | 'setPreference'>,
    private readonly onChange?: () => Promise<void> | void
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
   * never overwrites a user's configuration, only turns it on. With a
   * selection, only those products apply, and a chosen scope is the one field
   * an existing definition has overridden.
   */
  async applyPreset(
    preset: McpPreset,
    selection?: ApplyMcpPresetInput['selection']
  ): Promise<Settings> {
    const current = await this.settings.read()
    const selected = selection ? new Map(selection.map((entry) => [entry.name, entry.scope])) : null
    const servers: McpServerConfig[] = [...current.mcpServers]
    for (const definition of preset.servers) {
      if (selected && !selected.has(definition.name)) continue
      const scope = selected?.get(definition.name)
      const index = servers.findIndex((server) => server.name === definition.name)
      if (index === -1) servers.push({ ...withScope(definition, scope), enabled: true })
      else servers[index] = enableExisting(servers[index], definition, scope)
    }
    return this.commit(await this.settings.setPreference({ mcpServers: servers }))
  }

  /**
   * Switch a preset's members on or off in place. Only servers already in the
   * list are touched; nothing is added, and disabling never removes a server.
   */
  async setPresetEnabled(preset: McpPreset, enabled: boolean): Promise<Settings> {
    return this.patchPreset(preset, (server) => ({ ...server, enabled }))
  }

  /** Rewrite the preset's present members with one patch, in a single write. */
  private async patchPreset(
    preset: McpPreset,
    patch: (server: McpServerConfig) => McpServerConfig
  ): Promise<Settings> {
    const current = await this.settings.read()
    const names = new Set(preset.servers.map((server) => server.name))
    const mcpServers = current.mcpServers.map((server) =>
      names.has(server.name) ? patch(server) : server
    )
    return this.commit(await this.settings.setPreference({ mcpServers }))
  }

  /**
   * Write one public client ID onto every present member of a preset. The ID is
   * not a secret, so it is stored with the server rather than in the credential
   * store; OpenCode reads it from config, and a stored credential never reached
   * it because `{env:}` is not interpolated in an `oauth` block.
   */
  async setClientId(preset: McpPreset, clientId: string): Promise<Settings> {
    // The preset owns the callback it was designed around, so a stored member
    // that predates a port change is brought up to it in the same write.
    const callbacks = new Map<string, { callbackPort?: number; redirectUri?: string }>(
      preset.servers.map((server) => [
        server.name,
        { callbackPort: server.oauth?.callbackPort, redirectUri: server.oauth?.redirectUri }
      ])
    )
    return this.patchPreset(preset, (server) => {
      if (!server.oauth) return server
      // Retire any stored credential: the id in config is what OpenCode reads
      // now, so an older credential must not linger beside it.
      const rest = { ...server.oauth }
      delete rest.credentialID
      const callback = callbacks.get(server.name) ?? {}
      return {
        ...server,
        oauth: {
          ...rest,
          mode: 'static' as const,
          clientId,
          ...(callback.callbackPort === undefined ? {} : { callbackPort: callback.callbackPort }),
          ...(callback.redirectUri === undefined ? {} : { redirectUri: callback.redirectUri })
        }
      }
    })
  }

  /**
   * Turn an OpenCode-installed server off or back on. The disable is a list of
   * names the materializer writes as workspace overrides.
   */
  async setDiscoveredEnabled(name: string, enabled: boolean): Promise<Settings> {
    const current = await this.settings.read()
    const isDisabled = current.mcpDisabled.includes(name)
    if (isDisabled === !enabled) return current
    const mcpDisabled = enabled
      ? current.mcpDisabled.filter((item) => item !== name)
      : [...current.mcpDisabled, name]
    return this.commit(await this.settings.setPreference({ mcpDisabled }))
  }

  /** Tell the workspace materializer about a write; its failure is not ours. */
  private async commit(settings: Settings): Promise<Settings> {
    try {
      await this.onChange?.()
    } catch {
      // The settings write already succeeded; a workspace write may not block it.
    }
    return settings
  }
}

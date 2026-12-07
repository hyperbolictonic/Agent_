import type { McpPreset } from './mcp'

/**
 * Presets shipped with the build. Each entry is a real, usable group; leave a
 * server out rather than invent a configuration. Named in app.config.json by
 * `nameKey` / `summaryKey`.
 *
 * The reference set is npx-only on purpose: every command runs on a machine
 * with Node and needs no extra argument, so applying it cannot produce a
 * server that fails for a missing path or a missing Python runtime.
 */
export const MCP_PRESETS: McpPreset[] = [
  {
    id: 'reference',
    nameKey: 'settings.mcp.preset.reference.name',
    summaryKey: 'settings.mcp.preset.reference.summary',
    servers: [
      {
        name: 'memory',
        title: 'Memory',
        transport: 'local',
        command: 'npx -y @modelcontextprotocol/server-memory'
      },
      {
        name: 'sequential-thinking',
        title: 'Sequential thinking',
        transport: 'local',
        command: 'npx -y @modelcontextprotocol/server-sequential-thinking'
      }
    ]
  }
]

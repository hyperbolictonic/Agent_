/** Where one MCP server stands as OpenCode reports it. */
export type McpServerState = 'connected' | 'pending' | 'disabled' | 'failed' | 'needs_auth'

/** One MCP server as the tools column lists it. */
export interface McpServerInfo {
  name: string
  title?: string
  status: McpServerState
  /** Why the server failed or needs sign-in, when it did. */
  error?: string
}

/** How a server is reached: a local command or a remote URL. */
export type McpTransport = 'local' | 'remote'

/** One MCP server the app owns and can write into a workspace config. */
export interface McpServerConfig {
  name: string
  title?: string
  transport: McpTransport
  command?: string
  url?: string
  environment?: Record<string, string>
  enabled: boolean
}

/** A shipped group of servers that can be applied in one action. */
export interface McpPreset {
  id: string
  /** Label key in app.config.json. */
  nameKey: string
  summaryKey: string
  /** Definitions only; enabling is decided when the preset is applied. */
  servers: Omit<McpServerConfig, 'enabled'>[]
}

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

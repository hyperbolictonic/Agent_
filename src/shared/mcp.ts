import type { McpOAuthConfig } from './oauth'

/** Where one MCP server stands as OpenCode reports it. */
export type McpServerState = 'connected' | 'pending' | 'disabled' | 'failed' | 'needs_auth'

/** One MCP server as the tools column lists it. */
export interface McpServerInfo {
  name: string
  title?: string
  status: McpServerState
  /** Why the server failed or needs sign-in, when it did. */
  error?: string
  /** OpenCode's sign-in record for this server, when it has one. */
  integrationID?: string
}

/** One OAuth sign-in attempt the app started for an MCP server. */
export interface McpAuthAttempt {
  server: string
  integrationID: string
  attemptID: string
  url: string
  instructions: string
  mode: 'auto' | 'code'
  /** Provider expects a pasted code even in auto mode. */
  paste?: boolean
  /** Epoch ms when the attempt expires. */
  expires: number
}

/** Where one sign-in attempt stands. */
export type McpAuthState = 'pending' | 'complete' | 'failed' | 'expired'

/** A sign-in attempt's state, with a reason only when it failed. */
export interface McpAuthStatus {
  status: McpAuthState
  /** Reason for failed; absent otherwise. */
  message?: string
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
  oauth?: McpOAuthConfig
  /** Static headers for API-key servers (`oauth: none`). */
  headers?: Record<string, string>
  enabled: boolean
}

/** One server installed in OpenCode's own config, as the app can see it. */
export interface McpOpenCodeServer {
  name: string
  title?: string
  transport: McpTransport
  /** Local argv, kept raw so an override can reproduce the definition. */
  command?: string[]
  url?: string
  environment?: Record<string, string>
  /** True when the app disables it through a workspace override. */
  disabled: boolean
}

/** Split a command line into argv, honouring single/double quotes and backslash. */
export function splitCommand(line: string): string[] {
  const argv: string[] = []
  let arg = ''
  let started = false
  let quote: '"' | "'" | null = null

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    // A backslash quotes the next character everywhere except inside single
    // quotes, where the shell and mcp.json both keep it literal.
    if (char === '\\' && quote !== "'" && index + 1 < line.length) {
      arg += line[index + 1]
      started = true
      index += 1
      continue
    }
    if (quote) {
      if (char === quote) quote = null
      else arg += char
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      started = true
      continue
    }
    if (/\s/.test(char)) {
      if (started) argv.push(arg)
      arg = ''
      started = false
      continue
    }
    arg += char
    started = true
  }

  if (started) argv.push(arg)
  return argv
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

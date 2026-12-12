import type { McpPreset, McpServerConfig } from './mcp'

/**
 * The loopback port the sign-in process binds. Not OpenCode's default 19876:
 * the running service already holds that port, so the CLI cannot bind it and the
 * flow fails with "Failed to start server. Is port 19876 in use?". A Web client
 * matches a registered redirect exactly, so this host and port are the ones to
 * register; a Desktop client registers nothing and accepts any loopback port.
 */
const GOOGLE_CALLBACK_PORT = 19878
const GOOGLE_REDIRECT_URI = `http://localhost:${GOOGLE_CALLBACK_PORT}`

/** Google scope names become full auth URLs in the OAuth block. */
function googleScope(scope: string): string {
  return `https://www.googleapis.com/auth/${scope}`
}

/** One Workspace product; all nine share the preset's static client. */
function googleWorkspaceServer(
  name: string,
  title: string,
  url: string,
  scopes: string[]
): Omit<McpServerConfig, 'enabled'> {
  return {
    name,
    title,
    transport: 'remote',
    url,
    oauth: {
      mode: 'static',
      credentialID: 'google-workspace',
      clientIdEnv: 'GOOGLE_WORKSPACE_MCP_CLIENT_ID',
      clientSecretEnv: 'GOOGLE_WORKSPACE_MCP_CLIENT_SECRET',
      callbackPort: GOOGLE_CALLBACK_PORT,
      redirectUri: GOOGLE_REDIRECT_URI,
      scope: scopes.map(googleScope)
    }
  }
}

/** Resolve one shipped preset by id; an unknown id is a caller error. */
export function requirePreset(id: string): McpPreset {
  const preset = MCP_PRESETS.find((item) => item.id === id)
  if (!preset) throw new Error(`Unknown MCP preset "${id}"`)
  return preset
}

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
  },
  {
    id: 'google-workspace',
    nameKey: 'settings.mcp.preset.google.name',
    summaryKey: 'settings.mcp.preset.google.summary',
    servers: [
      googleWorkspaceServer('gmail', 'Gmail', 'https://gmailmcp.googleapis.com/mcp/v1', [
        'gmail.readonly',
        'gmail.compose',
        'gmail.modify',
        'gmail.settings.basic'
      ]),
      googleWorkspaceServer('drive', 'Drive', 'https://drivemcp.googleapis.com/mcp/v1', [
        'drive.readonly',
        'drive.file'
      ]),
      googleWorkspaceServer('docs', 'Docs', 'https://docsmcp.googleapis.com/mcp/v1', [
        'drive.readonly',
        'drive.file',
        'documents.readonly',
        'documents'
      ]),
      googleWorkspaceServer('sheets', 'Sheets', 'https://sheetsmcp.googleapis.com/mcp/v1', [
        'drive.readonly',
        'drive.file',
        'spreadsheets.readonly',
        'spreadsheets'
      ]),
      googleWorkspaceServer('slides', 'Slides', 'https://slidesmcp.googleapis.com/mcp/v1', [
        'drive.readonly',
        'drive.file',
        'presentations.readonly',
        'presentations'
      ]),
      googleWorkspaceServer('calendar', 'Calendar', 'https://calendarmcp.googleapis.com/mcp/v1', [
        'calendar.calendarlist.readonly',
        'calendar.events.freebusy',
        'calendar.events.readonly',
        'calendar.events'
      ]),
      googleWorkspaceServer('chat', 'Chat', 'https://chatmcp.googleapis.com/mcp/v1', [
        'chat.spaces.readonly',
        'chat.memberships.readonly',
        'chat.messages.readonly',
        'chat.messages.create',
        'chat.users.readstate',
        'chat.users.spacesettings'
      ]),
      googleWorkspaceServer('tasks', 'Tasks', 'https://tasksmcp.googleapis.com/mcp/v1', [
        'tasks.readonly',
        'tasks'
      ]),
      googleWorkspaceServer('people', 'People', 'https://people.googleapis.com/mcp/v1', [
        'directory.readonly',
        'userinfo.profile',
        'contacts.readonly'
      ])
    ]
  }
]

import { describe, expect, it, vi } from 'vitest'
import type { McpPreset, McpServerConfig } from '../../shared/mcp'
import type { Settings } from '../../shared/settings'
import { McpRegistry } from './registry'

const preset: McpPreset = {
  id: 'google-workspace',
  nameKey: 'settings.mcp.preset.google.name',
  summaryKey: 'settings.mcp.preset.google.summary',
  servers: [
    {
      name: 'gmail',
      transport: 'remote',
      url: 'https://gmailmcp.googleapis.com/mcp/v1',
      oauth: {
        mode: 'static',
        callbackPort: 19877,
        redirectUri: 'http://127.0.0.1:19877/mcp/oauth/callback'
      }
    },
    { name: 'drive', transport: 'remote', url: 'https://drivemcp.googleapis.com/mcp/v1' }
  ]
}

function settingsWith(mcpServers: McpServerConfig[]): {
  settings: { read: () => Promise<Settings>; setPreference: (patch: object) => Promise<Settings> }
  written: () => McpServerConfig[]
} {
  let current = { version: 1, mcpServers } as unknown as Settings
  return {
    settings: {
      read: async () => current,
      setPreference: async (patch: object) => {
        current = { ...current, ...patch } as Settings
        return current
      }
    },
    written: () => current.mcpServers
  }
}

const google = (name: string): McpServerConfig => ({
  name,
  transport: 'remote',
  url: `https://${name}mcp.googleapis.com/mcp/v1`,
  enabled: true,
  oauth: {
    mode: 'static',
    credentialID: 'google-workspace',
    scope: ['scope.readonly'],
    redirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback'
  }
})

describe('McpRegistry.setClientId', () => {
  it('writes the client ID literally on the preset members that exist', async () => {
    const { settings, written } = settingsWith([google('gmail')])
    const registry = new McpRegistry(settings)

    await registry.setClientId(preset, 'abc.apps.googleusercontent.com')

    const [gmail] = written()
    expect(gmail.oauth?.clientId).toBe('abc.apps.googleusercontent.com')
    expect(gmail.oauth?.mode).toBe('static')
  })

  it('drops the retired credential reference, which never reached OpenCode', async () => {
    const { settings, written } = settingsWith([google('gmail')])
    const registry = new McpRegistry(settings)

    await registry.setClientId(preset, 'abc.apps.googleusercontent.com')

    expect(written()[0].oauth?.credentialID).toBeUndefined()
  })

  it('brings a stored member onto the preset callback, which a port change moves', async () => {
    const stale = google('gmail')
    stale.oauth = {
      ...stale.oauth!,
      callbackPort: undefined,
      redirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback'
    }
    const { settings, written } = settingsWith([stale])
    const registry = new McpRegistry(settings)

    await registry.setClientId(preset, 'abc.apps.googleusercontent.com')

    expect(written()[0].oauth?.redirectUri).toBe('http://127.0.0.1:19877/mcp/oauth/callback')
    expect(written()[0].oauth?.callbackPort).toBe(19877)
  })

  it('leaves a server outside the preset alone', async () => {
    const other = { name: 'stripe', transport: 'remote', url: 'https://x', enabled: true } as McpServerConfig
    const { settings, written } = settingsWith([google('gmail'), other])
    const registry = new McpRegistry(settings)

    await registry.setClientId(preset, 'abc.apps.googleusercontent.com')

    expect(written()[1]).toEqual(other)
  })

  it('reconciles the change into every workspace once', async () => {
    const { settings } = settingsWith([google('gmail')])
    const onChange = vi.fn(async () => undefined)
    const registry = new McpRegistry(settings, onChange)

    await registry.setClientId(preset, 'abc.apps.googleusercontent.com')

    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

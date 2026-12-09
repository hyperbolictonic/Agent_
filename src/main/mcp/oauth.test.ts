import { describe, expect, it, vi } from 'vitest'
import type { McpServerConfig } from '../../shared/mcp'
import { credentialEnvNames } from '../../shared/oauth'
import {
  credentialEnvFor,
  envRequirements,
  oauthBlock,
  oauthServiceEnv,
  presetEnvRequirements
} from './oauth'

const server = (name: string, oauth: McpServerConfig['oauth']): McpServerConfig => ({
  name,
  transport: 'remote',
  url: `https://${name}.example/mcp`,
  oauth,
  enabled: true
})

describe('credentialEnvNames', () => {
  it('sanitises the id into an uppercase env name', () => {
    expect(credentialEnvNames('google.work-1')).toEqual({
      clientIdEnv: 'AGENT_MCP_GOOGLE_WORK_1_CLIENT_ID',
      clientSecretEnv: 'AGENT_MCP_GOOGLE_WORK_1_CLIENT_SECRET'
    })
  })
})

describe('credentialEnvFor', () => {
  it('prefers explicit env names', () => {
    expect(
      credentialEnvFor('gmail', {
        mode: 'static',
        clientIdEnv: 'MY_ID',
        clientSecretEnv: 'MY_SECRET',
        credentialID: 'google'
      })
    ).toEqual({ clientIdEnv: 'MY_ID', clientSecretEnv: 'MY_SECRET' })
  })

  it('uses the credential names when no explicit names are set', () => {
    expect(credentialEnvFor('gmail', { mode: 'static', credentialID: 'google.work-1' })).toEqual({
      clientIdEnv: 'AGENT_MCP_GOOGLE_WORK_1_CLIENT_ID',
      clientSecretEnv: 'AGENT_MCP_GOOGLE_WORK_1_CLIENT_SECRET'
    })
  })

  it('falls back to the sanitised server name', () => {
    expect(credentialEnvFor('Google Workspace', { mode: 'static' })).toEqual({
      clientIdEnv: 'AGENT_MCP_GOOGLE_WORKSPACE_CLIENT_ID',
      clientSecretEnv: 'AGENT_MCP_GOOGLE_WORKSPACE_CLIENT_SECRET'
    })
  })
})

describe('oauthBlock', () => {
  it('omits the block when a server has no OAuth config', () => {
    expect(oauthBlock('gmail', undefined)).toBeUndefined()
  })

  it('lets OpenCode discover for dynamic registration', () => {
    expect(oauthBlock('gmail', { mode: 'dynamic' })).toBeUndefined()
  })

  it('turns OAuth off for API-key servers', () => {
    expect(oauthBlock('gmail', { mode: 'none' })).toBe(false)
  })

  it('writes a public client ID literally, with no secret', () => {
    expect(
      oauthBlock('gmail', {
        mode: 'static',
        clientId: 'abc.apps.googleusercontent.com',
        scope: ['https://www.googleapis.com/auth/gmail.readonly'],
        redirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback'
      })
    ).toEqual({
      client_id: 'abc.apps.googleusercontent.com',
      scope: 'https://www.googleapis.com/auth/gmail.readonly',
      redirect_uri: 'http://127.0.0.1:19876/mcp/oauth/callback'
    })
  })

  it('references the env vars for a static client, including optional keys', () => {
    expect(
      oauthBlock('gmail', {
        mode: 'static',
        credentialID: 'google.work-1',
        scope: ['gmail.readonly', 'drive.readonly'],
        callbackPort: 19876,
        redirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback',
        authServerMetadataUrl: 'https://accounts.google.com/.well-known/openid-configuration'
      })
    ).toEqual({
      client_id: '{env:AGENT_MCP_GOOGLE_WORK_1_CLIENT_ID}',
      client_secret: '{env:AGENT_MCP_GOOGLE_WORK_1_CLIENT_SECRET}',
      scope: 'gmail.readonly drive.readonly',
      callback_port: 19876,
      redirect_uri: 'http://127.0.0.1:19876/mcp/oauth/callback',
      auth_server_metadata_url: 'https://accounts.google.com/.well-known/openid-configuration'
    })
  })

  it('includes only required and present optional keys', () => {
    expect(oauthBlock('gmail', { mode: 'static', scope: [] })).toEqual({
      client_id: '{env:AGENT_MCP_GMAIL_CLIENT_ID}',
      client_secret: '{env:AGENT_MCP_GMAIL_CLIENT_SECRET}'
    })
  })
})

describe('envRequirements', () => {
  const servers = [
    server('gmail', {
      mode: 'static',
      clientIdEnv: 'GMAIL_ID',
      clientSecretEnv: 'GMAIL_SECRET'
    }),
    server('drive', { mode: 'static', credentialID: 'google' }),
    server('docs', { mode: 'static', credentialID: 'missing' }),
    server('search', { mode: 'dynamic' })
  ]

  it('reports env vars when both are set', () => {
    expect(
      envRequirements(servers.slice(0, 1), new Set(), { GMAIL_ID: 'a', GMAIL_SECRET: 'b' })
    ).toEqual([
      {
        name: 'gmail',
        clientIdEnv: 'GMAIL_ID',
        clientSecretEnv: 'GMAIL_SECRET',
        clientIdSet: true,
        clientSecretSet: true,
        source: 'env'
      }
    ])
  })

  it('reports a stored credential when the env vars are absent', () => {
    expect(envRequirements(servers.slice(1, 2), new Set(['google']), {})).toEqual([
      {
        name: 'drive',
        clientIdEnv: 'AGENT_MCP_GOOGLE_CLIENT_ID',
        clientSecretEnv: 'AGENT_MCP_GOOGLE_CLIENT_SECRET',
        clientIdSet: true,
        clientSecretSet: true,
        source: 'stored'
      }
    ])
  })

  it('reports missing when neither env nor a stored credential resolves it', () => {
    expect(envRequirements(servers.slice(2, 4), new Set(), {})).toEqual([
      {
        name: 'docs',
        clientIdEnv: 'AGENT_MCP_MISSING_CLIENT_ID',
        clientSecretEnv: 'AGENT_MCP_MISSING_CLIENT_SECRET',
        clientIdSet: false,
        clientSecretSet: false,
        source: 'missing'
      }
    ])
  })

  it('lets an env var cover one half and the stored credential the other', () => {
    expect(
      envRequirements(servers.slice(1, 2), new Set(['google']), { AGENT_MCP_GOOGLE_CLIENT_ID: 'a' })
    ).toEqual([
      {
        name: 'drive',
        clientIdEnv: 'AGENT_MCP_GOOGLE_CLIENT_ID',
        clientSecretEnv: 'AGENT_MCP_GOOGLE_CLIENT_SECRET',
        clientIdSet: true,
        clientSecretSet: true,
        source: 'stored'
      }
    ])
  })
})

describe('oauthServiceEnv', () => {
  const gmail = server('gmail', { mode: 'static', credentialID: 'google' })
  const store = { secret: vi.fn(async () => ({ clientId: 'cid', secret: 'shh' })) }

  it('injects the stored values when the env vars are absent', async () => {
    expect(await oauthServiceEnv([gmail], store, {})).toEqual({
      AGENT_MCP_GOOGLE_CLIENT_ID: 'cid',
      AGENT_MCP_GOOGLE_CLIENT_SECRET: 'shh'
    })
  })

  it('does not override env vars that are already set', async () => {
    const env = {
      AGENT_MCP_GOOGLE_CLIENT_ID: 'from-env',
      AGENT_MCP_GOOGLE_CLIENT_SECRET: 'also-env'
    }
    expect(await oauthServiceEnv([gmail], store, env)).toEqual({})
  })

  it('fills only the missing half', async () => {
    expect(
      await oauthServiceEnv([gmail], store, { AGENT_MCP_GOOGLE_CLIENT_ID: 'from-env' })
    ).toEqual({
      AGENT_MCP_GOOGLE_CLIENT_SECRET: 'shh'
    })
  })

  it('skips a server whose credential is gone, with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const missing = { secret: vi.fn(async () => Promise.reject(new Error('gone'))) }

    expect(await oauthServiceEnv([gmail], missing, {})).toEqual({})
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('ignores servers without a stored credential or without static mode', async () => {
    const dynamic = server('search', { mode: 'dynamic' })
    const noID = server('docs', { mode: 'static' })
    expect(await oauthServiceEnv([dynamic, noID], store, {})).toEqual({})
  })
})

describe('presetEnvRequirements', () => {
  it('reads the preset servers before any of them is applied', () => {
    const rows = presetEnvRequirements('google-workspace', new Set(), {})

    expect(rows.map((row) => row.name)).toEqual([
      'gmail',
      'drive',
      'docs',
      'sheets',
      'slides',
      'calendar',
      'chat',
      'tasks',
      'people'
    ])
    expect(rows[0]).toEqual({
      name: 'gmail',
      clientIdEnv: 'GOOGLE_WORKSPACE_MCP_CLIENT_ID',
      clientSecretEnv: 'GOOGLE_WORKSPACE_MCP_CLIENT_SECRET',
      clientIdSet: false,
      clientSecretSet: false,
      source: 'missing'
    })
  })

  it('reports a stored credential as the source for the shared client', () => {
    const rows = presetEnvRequirements('google-workspace', new Set(['google-workspace']), {})
    expect(rows.every((row) => row.source === 'stored')).toBe(true)
  })

  it('rejects an unknown preset id', () => {
    expect(() => presetEnvRequirements('nope', new Set(), {})).toThrow(/Unknown MCP preset/)
  })
})

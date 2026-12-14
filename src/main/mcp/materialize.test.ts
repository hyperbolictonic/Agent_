import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { McpOpenCodeServer, McpServerConfig } from '../../shared/mcp'
import { writeMcpConfig } from './materialize'

const roots: string[] = []

async function tempFolder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'mcp-materialize-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

/** The shape these tests read back; the real config has more keys. */
interface WrittenConfig {
  $schema?: string
  default_agent?: string
  mcp: { timeout?: number; servers?: Record<string, unknown> }
}

/** The config file as parsed JSON, for assertions. */
async function readConfig(directory: string): Promise<WrittenConfig> {
  const text = await readFile(join(directory, '.opencode', 'opencode.json'), 'utf8')
  return JSON.parse(text) as WrittenConfig
}

const local: McpServerConfig = {
  name: 'files',
  transport: 'local',
  command: 'npx -y "@scope/files" "C:/My Docs"',
  environment: { FILES_TOKEN: 'abc' },
  enabled: true
}

const remote: McpServerConfig = {
  name: 'docs',
  transport: 'remote',
  url: 'https://docs.example/mcp',
  enabled: true
}

const localOverride: McpOpenCodeServer = {
  name: 'broken',
  transport: 'local',
  command: ['node', 'broken.js'],
  environment: { BROKEN_TOKEN: 'x' },
  disabled: true
}

const remoteOverride: McpOpenCodeServer = {
  name: 'legacy',
  transport: 'remote',
  url: 'https://legacy.example/mcp',
  disabled: true
}

describe('writeMcpConfig', () => {
  it('writes enabled local and remote servers under mcp.servers', async () => {
    const directory = await tempFolder()
    await writeMcpConfig(directory, [local, remote])

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      files: {
        type: 'local',
        command: ['npx', '-y', '@scope/files', 'C:/My Docs'],
        environment: { FILES_TOKEN: 'abc' }
      },
      docs: { type: 'remote', url: 'https://docs.example/mcp' }
    })
  })

  it('preserves an unrelated top-level key and an unrelated mcp.servers entry', async () => {
    const directory = await tempFolder()
    await mkdir(join(directory, '.opencode'), { recursive: true })
    await writeFile(
      join(directory, '.opencode', 'opencode.json'),
      JSON.stringify({
        $schema: 'https://opencode.ai/config.json',
        default_agent: 'assistant',
        mcp: {
          timeout: 5000,
          servers: { mine: { type: 'remote', url: 'https://mine.example/mcp' } }
        }
      }),
      'utf8'
    )

    await writeMcpConfig(directory, [remote])

    const config = await readConfig(directory)
    expect(config.$schema).toBe('https://opencode.ai/config.json')
    expect(config.default_agent).toBe('assistant')
    expect(config.mcp.timeout).toBe(5000)
    expect(config.mcp.servers).toEqual({
      mine: { type: 'remote', url: 'https://mine.example/mcp' },
      docs: { type: 'remote', url: 'https://docs.example/mcp' }
    })
  })

  it('removes an app-owned entry once it is disabled, keeping other servers', async () => {
    const directory = await tempFolder()
    await mkdir(join(directory, '.opencode'), { recursive: true })
    await writeFile(
      join(directory, '.opencode', 'opencode.json'),
      JSON.stringify({ mcp: { servers: { mine: { type: 'remote', url: 'https://mine' } } } }),
      'utf8'
    )

    await writeMcpConfig(directory, [local, remote])
    await writeMcpConfig(directory, [{ ...local, enabled: false }, remote])

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      mine: { type: 'remote', url: 'https://mine' },
      docs: { type: 'remote', url: 'https://docs.example/mcp' }
    })
  })

  it('leaves a disabled server out of the file', async () => {
    const directory = await tempFolder()
    await writeMcpConfig(directory, [{ ...local, enabled: false }, remote])

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      docs: { type: 'remote', url: 'https://docs.example/mcp' }
    })
  })

  it('skips a local server whose command splits to nothing', async () => {
    const directory = await tempFolder()
    await writeMcpConfig(directory, [{ ...local, command: '   ' }])

    const config = await readConfig(directory)
    expect(config).toEqual({})
  })

  it('starts from an empty config when the file is not valid JSON', async () => {
    const directory = await tempFolder()
    await mkdir(join(directory, '.opencode'), { recursive: true })
    await writeFile(join(directory, '.opencode', 'opencode.json'), '{ not json', 'utf8')

    await writeMcpConfig(directory, [remote])

    const config = await readConfig(directory)
    expect(config).toEqual({ mcp: { servers: { docs: { type: 'remote', url: remote.url } } } })
  })

  it('writes a disabled discovered server as a full override entry', async () => {
    const directory = await tempFolder()
    await writeMcpConfig(directory, [remote], [localOverride, remoteOverride])

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      docs: { type: 'remote', url: 'https://docs.example/mcp' },
      broken: {
        type: 'local',
        command: ['node', 'broken.js'],
        disabled: true,
        environment: { BROKEN_TOKEN: 'x' }
      },
      legacy: { type: 'remote', url: 'https://legacy.example/mcp', disabled: true }
    })
  })

  it('removes an override when the server is enabled again, keeping unrelated entries', async () => {
    const directory = await tempFolder()
    await mkdir(join(directory, '.opencode'), { recursive: true })
    await writeFile(
      join(directory, '.opencode', 'opencode.json'),
      JSON.stringify({ mcp: { servers: { mine: { type: 'remote', url: 'https://mine' } } } }),
      'utf8'
    )

    await writeMcpConfig(directory, [remote], [localOverride])
    await writeMcpConfig(directory, [remote])

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      mine: { type: 'remote', url: 'https://mine' },
      docs: { type: 'remote', url: 'https://docs.example/mcp' }
    })
  })

  it('writes oauth and headers on a remote server', async () => {
    const directory = await tempFolder()
    const secured: McpServerConfig = {
      name: 'gmail',
      transport: 'remote',
      url: 'https://gmail.googleapis.com/mcp/v1',
      oauth: { mode: 'static', credentialID: 'google-one', scope: ['gmail.readonly'] },
      headers: { 'X-API-Key': 'api-key' },
      enabled: true
    }

    await writeMcpConfig(directory, [secured])

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      gmail: {
        type: 'remote',
        url: 'https://gmail.googleapis.com/mcp/v1',
        headers: { 'X-API-Key': 'api-key' },
        oauth: {
          client_id: '{env:AGENT_MCP_GOOGLE_ONE_CLIENT_ID}',
          client_secret: '{env:AGENT_MCP_GOOGLE_ONE_CLIENT_SECRET}',
          scope: 'gmail.readonly'
        }
      }
    })
  })

  it('keeps oauth and headers on a disabled remote override', async () => {
    const directory = await tempFolder()
    await mkdir(join(directory, '.opencode'), { recursive: true })
    await writeFile(
      join(directory, '.opencode', 'opencode.json'),
      JSON.stringify({
        mcp: {
          servers: {
            gmail: {
              type: 'remote',
              url: 'https://gmail.googleapis.com/mcp/v1',
              oauth: { client_id: '{env:X}', client_secret: '{env:Y}' },
              headers: { 'X-API-Key': 'api-key' }
            }
          }
        }
      }),
      'utf8'
    )

    const override: McpOpenCodeServer = {
      name: 'gmail',
      transport: 'remote',
      url: 'https://gmail.googleapis.com/mcp/v1',
      disabled: true
    }
    await writeMcpConfig(directory, [], [override])

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      gmail: {
        type: 'remote',
        url: 'https://gmail.googleapis.com/mcp/v1',
        disabled: true,
        oauth: { client_id: '{env:X}', client_secret: '{env:Y}' },
        headers: { 'X-API-Key': 'api-key' }
      }
    })
  })

  it('points a brokered server at the proxy with the caller key it needs', async () => {
    const directory = await tempFolder()
    const gmail: McpServerConfig = {
      name: 'gmail',
      transport: 'remote',
      url: 'https://gmailmcp.googleapis.com/mcp/v1',
      enabled: true
    }

    await writeMcpConfig(directory, [gmail], [], (name) =>
      name === 'gmail'
        ? {
            url: 'http://127.0.0.1:41234/google/gmail',
            headers: { 'x-agent-mcp-key': 'secret-key' }
          }
        : null
    )

    const config = await readConfig(directory)
    expect(config.mcp.servers).toEqual({
      gmail: {
        type: 'remote',
        url: 'http://127.0.0.1:41234/google/gmail',
        oauth: false,
        headers: { 'x-agent-mcp-key': 'secret-key' }
      }
    })
  })
})

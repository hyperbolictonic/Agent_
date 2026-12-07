import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { discoverOpenCodeServers, parseOpenCodeServers } from './discovery'

const roots: string[] = []

async function tempFolder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'mcp-discovery-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('parseOpenCodeServers', () => {
  it('reads mcp.servers with local argv, remote URL, title and environment', () => {
    const text = JSON.stringify({
      mcp: {
        servers: {
          files: {
            type: 'local',
            command: ['npx', '-y', 'files-mcp'],
            environment: { FILES_ROOT: 'C:/docs' }
          },
          docs: { type: 'remote', url: 'https://docs.example/mcp', title: 'Docs' }
        }
      }
    })

    expect(parseOpenCodeServers(text)).toEqual([
      {
        name: 'docs',
        title: 'Docs',
        transport: 'remote',
        url: 'https://docs.example/mcp'
      },
      {
        name: 'files',
        transport: 'local',
        command: ['npx', '-y', 'files-mcp'],
        environment: { FILES_ROOT: 'C:/docs' }
      }
    ])
  })

  it('accepts the legacy shape where mcp itself is the server record', () => {
    const text = JSON.stringify({
      mcp: { search: { type: 'remote', url: 'https://search.example/mcp' } }
    })

    expect(parseOpenCodeServers(text)).toEqual([
      { name: 'search', transport: 'remote', url: 'https://search.example/mcp' }
    ])
  })

  it('skips malformed entries and servers disabled globally', () => {
    const text = JSON.stringify({
      mcp: {
        servers: {
          nocommand: { type: 'local', command: [] },
          badcommand: { type: 'local', command: 'npx files-mcp' },
          nourl: { type: 'remote' },
          unknown: { type: 'sse', url: 'https://sse.example/mcp' },
          notobject: 'nope',
          off: { type: 'remote', url: 'https://off.example/mcp', disabled: true },
          good: { type: 'remote', url: 'https://good.example/mcp' }
        }
      }
    })

    expect(parseOpenCodeServers(text)).toEqual([
      { name: 'good', transport: 'remote', url: 'https://good.example/mcp' }
    ])
  })

  it('returns no servers for invalid JSON or a config without entries', () => {
    expect(parseOpenCodeServers('{ not json')).toEqual([])
    expect(parseOpenCodeServers('{}')).toEqual([])
    expect(parseOpenCodeServers(JSON.stringify({ mcp: { timeout: 5000 } }))).toEqual([])
  })
})

describe('discoverOpenCodeServers', () => {
  it('marks the servers the app disables and leaves the rest enabled', async () => {
    const directory = await tempFolder()
    await writeFile(
      join(directory, 'opencode.json'),
      JSON.stringify({
        mcp: {
          servers: {
            files: { type: 'local', command: ['npx', 'files-mcp'] },
            docs: { type: 'remote', url: 'https://docs.example/mcp' }
          }
        }
      }),
      'utf8'
    )

    expect(await discoverOpenCodeServers(directory, ['files'])).toEqual([
      { name: 'docs', transport: 'remote', url: 'https://docs.example/mcp', disabled: false },
      {
        name: 'files',
        transport: 'local',
        command: ['npx', 'files-mcp'],
        disabled: true
      }
    ])
  })

  it('returns no servers when the config file is missing', async () => {
    const directory = join(await tempFolder(), 'missing')
    await mkdir(directory, { recursive: true })
    expect(await discoverOpenCodeServers(directory, [])).toEqual([])
  })
})

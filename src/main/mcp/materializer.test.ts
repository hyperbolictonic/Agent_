import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Chat } from '../../shared/chat-types'
import type { McpOpenCodeServer, McpServerConfig } from '../../shared/mcp'
import type { Project } from '../../shared/project-types'
import type { Settings } from '../../shared/settings'
import type { Bot } from '../../shared/types'
import { McpMaterializer } from './materializer'

const roots: string[] = []

async function tempFolder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'mcp-materializer-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

const remote: McpServerConfig = {
  name: 'docs',
  transport: 'remote',
  url: 'https://docs.example/mcp',
  enabled: true
}

const settings = (servers: McpServerConfig[]): Settings => ({
  version: 1,
  modules: {},
  showOpenCodeAgents: true,
  disabledAvatarPacks: [],
  defaultAvatarBackground: null,
  defaultSpendMode: 'free',
  mcpServers: servers,
  mcpDisabled: []
})

const bot = (workspace: string): Bot => ({
  id: workspace,
  name: 'Ada',
  color: '#f97316',
  createdAt: 0,
  workspace,
  profile: { roleID: 'personal-assistant', skillIDs: [] }
})

const chat = (workspace: string): Chat => ({
  id: workspace,
  name: 'Notes',
  workspace,
  sessionID: '',
  botID: 'bot-1',
  participants: [],
  createdAt: 0,
  updatedAt: 0
})

const project = (folder: string): Project => ({
  id: folder,
  name: 'Site',
  folder,
  brief: '',
  participants: [],
  createdAt: 0,
  updatedAt: 0
})

/** Fake registries over fixed directories, plus settings carrying `servers`. */
function deps(
  directories: { bots?: string[]; chats?: string[]; projects?: string[] },
  servers: McpServerConfig[],
  overrides: McpOpenCodeServer[] = []
): ConstructorParameters<typeof McpMaterializer>[0] {
  return {
    settings: { read: async () => settings(servers) },
    bots: { list: async () => (directories.bots ?? []).map(bot) },
    chats: { list: async () => (directories.chats ?? []).map(chat) },
    projects: { list: async () => (directories.projects ?? []).map(project) },
    discovery: { list: async () => overrides }
  }
}

/** Whether the workspace config exists and carries the given server names. */
async function serversIn(directory: string): Promise<Record<string, unknown>> {
  const text = await readFile(join(directory, '.opencode', 'opencode.json'), 'utf8')
  const config = JSON.parse(text) as { mcp?: { servers?: Record<string, unknown> } }
  return config.mcp?.servers ?? {}
}

/** The names in one workspace's config, in file order. */
async function serverNames(directory: string): Promise<string[]> {
  return Object.keys(await serversIn(directory))
}

describe('McpMaterializer', () => {
  it('writes each distinct workspace once', async () => {
    const a = await tempFolder()
    const b = await tempFolder()
    const materializer = new McpMaterializer(
      deps({ bots: [a, a], chats: [b], projects: [a] }, [remote])
    )

    await materializer.apply([remote])

    expect(await serverNames(a)).toEqual(['docs'])
    expect(await serverNames(b)).toEqual(['docs'])
  })

  it('keeps going when one workspace cannot be written', async () => {
    const root = await tempFolder()
    const blocked = join(root, 'blocked')
    const good = join(root, 'good')
    await writeFile(blocked, 'not a folder', 'utf8')
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const materializer = new McpMaterializer(deps({ bots: [blocked, good] }, [remote]))

    await materializer.reconcile()

    expect(errors).toHaveBeenCalledTimes(1)
    expect(await serverNames(good)).toEqual(['docs'])
  })

  it('applies the settings set to one directory', async () => {
    const root = await tempFolder()
    const target = join(root, 'target')
    const other = join(root, 'other')
    await mkdir(other, { recursive: true })
    const materializer = new McpMaterializer(deps({}, [remote]))

    await materializer.applyTo(target)

    expect(await serverNames(target)).toEqual(['docs'])
    await expect(serverNames(other)).rejects.toThrow()
  })

  it('writes a discovered disable override into every workspace', async () => {
    const a = await tempFolder()
    const b = await tempFolder()
    const override: McpOpenCodeServer = {
      name: 'legacy',
      transport: 'remote',
      url: 'https://legacy.example/mcp',
      disabled: true
    }
    const materializer = new McpMaterializer(deps({ bots: [a], chats: [b] }, [remote], [override]))

    await materializer.apply([remote])

    expect(await serversIn(a)).toEqual({
      docs: { type: 'remote', url: 'https://docs.example/mcp' },
      legacy: { type: 'remote', url: 'https://legacy.example/mcp', disabled: true }
    })
    expect(await serversIn(b)).toEqual({
      docs: { type: 'remote', url: 'https://docs.example/mcp' },
      legacy: { type: 'remote', url: 'https://legacy.example/mcp', disabled: true }
    })
  })
})

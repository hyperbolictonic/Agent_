import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { McpPreset } from '../shared/mcp'
import { McpRegistry } from './mcp/registry'
import { SettingsService } from './settings'

const roots: string[] = []

async function tempFile(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'settings-'))
  roots.push(root)
  return join(root, 'settings.json')
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

/** A preset whose two servers exercise both transports. */
const preset: McpPreset = {
  id: 'notes',
  nameKey: 'mcp.preset.notes',
  summaryKey: 'mcp.preset.notes.summary',
  servers: [
    { name: 'drive', title: 'Drive', transport: 'remote', url: 'https://drive.example/mcp' },
    { name: 'notes', transport: 'local', command: 'notes-mcp' }
  ]
}

describe('McpRegistry', () => {
  it('adds a server enabled and refuses a duplicate name', async () => {
    const service = new SettingsService(await tempFile())
    const mcp = new McpRegistry(service)
    const added = await mcp.add({
      name: 'search',
      transport: 'remote',
      url: 'https://search.example/mcp'
    })
    expect(added.mcpServers).toEqual([
      { name: 'search', transport: 'remote', url: 'https://search.example/mcp', enabled: true }
    ])

    await expect(
      mcp.add({ name: 'search', transport: 'local', command: 'search-mcp' })
    ).rejects.toThrow(/already exists/)
    expect((await service.read()).mcpServers).toHaveLength(1)
  })

  it('applies a preset without duplicating, dropping or overwriting servers', async () => {
    const service = new SettingsService(await tempFile())
    const mcp = new McpRegistry(service)
    await mcp.add({
      name: 'drive',
      title: 'Old title',
      transport: 'remote',
      url: 'https://old.example/mcp'
    })
    await mcp.setEnabled('drive', false)
    await mcp.add({ name: 'personal', transport: 'local', command: 'my-mcp' })

    const applied = await mcp.applyPreset(preset)

    // `drive` keeps the user's own definition and is only re-enabled; the
    // preset's missing `notes` is appended; `personal` is untouched.
    expect(applied.mcpServers).toEqual([
      {
        name: 'drive',
        title: 'Old title',
        transport: 'remote',
        url: 'https://old.example/mcp',
        enabled: true
      },
      { name: 'personal', transport: 'local', command: 'my-mcp', enabled: true },
      { name: 'notes', transport: 'local', command: 'notes-mcp', enabled: true }
    ])
    expect((await service.read()).mcpServers).toEqual(applied.mcpServers)
  })
})

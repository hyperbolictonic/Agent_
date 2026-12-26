import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { McpPreset } from '../shared/mcp'
import { requirePreset } from '../shared/mcp-presets'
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

/** A preset with per-product OAuth scopes, mirroring the Google shape. */
const scoped: McpPreset = {
  id: 'workspace',
  nameKey: 'mcp.preset.workspace',
  summaryKey: 'mcp.preset.workspace.summary',
  servers: [
    {
      name: 'gmail',
      title: 'Gmail',
      transport: 'remote',
      url: 'https://gmail.example/mcp',
      oauth: { mode: 'static', credentialID: 'google', scope: ['gmail.readonly'] }
    },
    {
      name: 'drive',
      title: 'Drive',
      transport: 'remote',
      url: 'https://drive.example/mcp',
      oauth: { mode: 'static', credentialID: 'google', scope: ['drive.readonly'] }
    }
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

  it('applies only the selected products of a preset', async () => {
    const service = new SettingsService(await tempFile())
    const mcp = new McpRegistry(service)

    const applied = await mcp.applyPreset(scoped, [{ name: 'gmail' }])

    expect(applied.mcpServers).toHaveLength(1)
    expect(applied.mcpServers[0]).toMatchObject({
      name: 'gmail',
      title: 'Gmail',
      enabled: true,
      oauth: { mode: 'static', credentialID: 'google', scope: ['gmail.readonly'] }
    })
  })

  it('replaces the scope with the chosen one and keeps unrelated servers', async () => {
    const service = new SettingsService(await tempFile())
    const mcp = new McpRegistry(service)
    await mcp.add({
      name: 'gmail',
      title: 'My Gmail',
      transport: 'remote',
      url: 'https://my.example/gmail'
    })
    await mcp.add({ name: 'personal', transport: 'local', command: 'my-mcp' })
    await mcp.setEnabled('personal', false)

    const applied = await mcp.applyPreset(scoped, [
      { name: 'gmail', scope: ['gmail.modify', 'gmail.compose'] },
      { name: 'unknown' }
    ])

    expect(applied.mcpServers).toHaveLength(2)
    expect(applied.mcpServers.find((server) => server.name === 'gmail')).toMatchObject({
      title: 'My Gmail',
      url: 'https://my.example/gmail',
      enabled: true,
      oauth: { mode: 'static', credentialID: 'google', scope: ['gmail.modify', 'gmail.compose'] }
    })
    expect(applied.mcpServers.find((server) => server.name === 'personal')).toMatchObject({
      enabled: false
    })
  })

  it('switches only present preset members on and never adds one', async () => {
    const service = new SettingsService(await tempFile())
    const mcp = new McpRegistry(service)
    await mcp.add({ name: 'gmail', transport: 'remote', url: 'https://my.example/gmail' })
    await mcp.setEnabled('gmail', false)

    const switched = await mcp.setPresetEnabled(scoped, true)

    expect(switched.mcpServers).toEqual([
      {
        name: 'gmail',
        transport: 'remote',
        url: 'https://my.example/gmail',
        enabled: true
      }
    ])
  })

  it('switches present members off without removing or changing them', async () => {
    const service = new SettingsService(await tempFile())
    const mcp = new McpRegistry(service)
    await mcp.add({
      name: 'gmail',
      title: 'My Gmail',
      transport: 'remote',
      url: 'https://my.example/gmail'
    })
    await mcp.add({ name: 'personal', transport: 'local', command: 'my-mcp' })

    const switched = await mcp.setPresetEnabled(scoped, false)

    expect(switched.mcpServers).toEqual([
      {
        name: 'gmail',
        title: 'My Gmail',
        transport: 'remote',
        url: 'https://my.example/gmail',
        enabled: false
      },
      { name: 'personal', transport: 'local', command: 'my-mcp', enabled: true }
    ])
  })

  it('refuses an unknown preset id', () => {
    expect(() => requirePreset('nope')).toThrow('Unknown MCP preset "nope"')
  })

  it('records and clears a discovered disable, notifying on each real change', async () => {
    const service = new SettingsService(await tempFile())
    const changed = vi.fn()
    const mcp = new McpRegistry(service, changed)

    const disabled = await mcp.setDiscoveredEnabled('legacy', false)
    expect(disabled.mcpDisabled).toEqual(['legacy'])
    expect(changed).toHaveBeenCalledTimes(1)

    const again = await mcp.setDiscoveredEnabled('legacy', false)
    expect(again.mcpDisabled).toEqual(['legacy'])
    expect(changed).toHaveBeenCalledTimes(1)

    const enabled = await mcp.setDiscoveredEnabled('legacy', true)
    expect(enabled.mcpDisabled).toEqual([])
    expect(changed).toHaveBeenCalledTimes(2)
    expect((await service.read()).mcpDisabled).toEqual([])
  })
})

describe('SettingsService reply appearance', () => {
  it('defaults detail sizes to small and the highlight to grey', async () => {
    const service = new SettingsService(await tempFile())

    expect(await service.read()).toMatchObject({
      thinkingTextSize: 'small',
      toolTextSize: 'small',
      replyHighlight: 'grey'
    })

    const next = await service.setPreference({ thinkingTextSize: 'large' })
    expect(next.thinkingTextSize).toBe('large')
    expect(next.toolTextSize).toBe('small')
    expect((await service.read()).thinkingTextSize).toBe('large')
  })

  it('persists the reply highlight preset', async () => {
    const service = new SettingsService(await tempFile())

    const next = await service.setPreference({ replyHighlight: 'orange' })
    expect(next.replyHighlight).toBe('orange')
    expect((await service.read()).replyHighlight).toBe('orange')
  })
})

describe('SettingsService images folder', () => {
  it('sets a trimmed folder and clears it again', async () => {
    const service = new SettingsService(await tempFile())
    const folder = join('D:', 'Pictures', 'Agent images')

    expect((await service.setImagesRoot(`  ${folder}  `)).imagesRoot).toBe(folder)
    expect((await service.read()).imagesRoot).toBe(folder)

    expect((await service.setImagesRoot(null)).imagesRoot).toBeUndefined()
    expect((await service.read()).imagesRoot).toBeUndefined()
  })

  it('rejects a relative images folder', async () => {
    const service = new SettingsService(await tempFile())

    await expect(service.setImagesRoot('relative/images')).rejects.toThrow('absolute path')
    expect((await service.read()).imagesRoot).toBeUndefined()
  })
})

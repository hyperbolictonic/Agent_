import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Settings } from '../../shared/settings'
import type { SettingsService } from '../settings'
import { folderName, workspaceFolder, WorkspaceLocations } from './locations'

const roots: string[] = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

function fakeSettings(workspaceRoot?: string, imagesRoot?: string): SettingsService {
  const settings: Settings = {
    version: 1,
    modules: {},
    showOpenCodeAgents: true,
    disabledAvatarPacks: [],
    defaultAvatarBackground: null,
    defaultSpendMode: 'free',
    mcpServers: [],
    mcpDisabled: [],
    workspaceRoot,
    imagesRoot
  }
  return { read: async () => settings } as unknown as SettingsService
}

const documents = join('C:', 'Users', 'mike', 'Documents')

describe('workspace folders', () => {
  it('keeps a readable folder name and strips path characters', () => {
    expect(folderName('Agent_')).toBe('Agent_')
    expect(folderName('Launch: crew?')).toBe('Launch crew')
    expect(folderName('...')).toBe('workspace')
    expect(workspaceFolder('Launch crew!', 'abcdef12-3456')).toBe('launch-crew-abcdef12')
  })

  it('defaults under Documents/<app name> and splits agents from chats', async () => {
    const info = await new WorkspaceLocations(documents, fakeSettings()).info()
    expect(info.root).toBe(join(documents, 'Agent_'))
    expect(info.agents).toBe(join(documents, 'Agent_', 'agents'))
    expect(info.chats).toBe(join(documents, 'Agent_', 'chats'))
    expect(info.projects).toBe(join(documents, 'Agent_', 'projects'))
    expect(info.images).toBe(join(documents, 'Agent_', 'images'))
    expect(info.configuredRoot).toBeUndefined()
    expect(info.configuredImages).toBeUndefined()
  })

  it('uses a configured absolute root', async () => {
    const configured = join('D:', 'Projects', 'Agent_')
    const info = await new WorkspaceLocations(documents, fakeSettings(configured)).info()
    expect(info.root).toBe(configured)
    expect(info.configuredRoot).toBe(configured)
    expect(info.images).toBe(join(configured, 'images'))
  })

  it('reports the saved images folder and keeps the default beside the root', async () => {
    const configured = join('D:', 'Pictures', 'Agent images')
    const info = await new WorkspaceLocations(documents, fakeSettings(undefined, configured)).info()
    expect(info.configuredImages).toBe(configured)
    expect(info.images).toBe(join(documents, 'Agent_', 'images'))
  })

  it('accepts an absolute chat parent and rejects a relative one', async () => {
    const locations = new WorkspaceLocations(documents, fakeSettings())
    const override = join('D:', 'Projects', 'Marketing')
    expect(await locations.chatParent(override)).toBe(override)
    await expect(locations.chatParent('relative/folder')).rejects.toThrow('absolute path')
    expect(await locations.chatParent()).toBe(join(documents, 'Agent_', 'chats'))
  })
})

describe('ensureImages', () => {
  it('creates the default images folder under the root', async () => {
    const docs = await mkdtemp(join(tmpdir(), 'locations-'))
    roots.push(docs)
    const locations = new WorkspaceLocations(docs, fakeSettings())

    const images = await locations.ensureImages()

    expect(images).toBe(join(docs, 'Agent_', 'images'))
    expect(existsSync(images)).toBe(true)
  })
})

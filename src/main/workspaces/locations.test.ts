import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Settings } from '../../shared/settings'
import type { SettingsService } from '../settings'
import { folderName, workspaceFolder, WorkspaceLocations } from './locations'

function fakeSettings(workspaceRoot?: string): SettingsService {
  const settings: Settings = {
    version: 1,
    modules: {},
    showOpenCodeAgents: true,
    disabledAvatarPacks: [],
    defaultAvatarBackground: null,
    defaultSpendMode: 'free',
    mcpServers: [],
    mcpDisabled: [],
    workspaceRoot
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
    expect(info.configuredRoot).toBeUndefined()
  })

  it('uses a configured absolute root', async () => {
    const configured = join('D:', 'Projects', 'Agent_')
    const info = await new WorkspaceLocations(documents, fakeSettings(configured)).info()
    expect(info.root).toBe(configured)
    expect(info.configuredRoot).toBe(configured)
  })

  it('accepts an absolute chat parent and rejects a relative one', async () => {
    const locations = new WorkspaceLocations(documents, fakeSettings())
    const override = join('D:', 'Projects', 'Marketing')
    expect(await locations.chatParent(override)).toBe(override)
    await expect(locations.chatParent('relative/folder')).rejects.toThrow('absolute path')
    expect(await locations.chatParent()).toBe(join(documents, 'Agent_', 'chats'))
  })
})

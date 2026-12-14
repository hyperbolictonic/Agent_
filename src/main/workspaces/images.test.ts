import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Settings } from '../../shared/settings'
import type { SettingsService } from '../settings'
import { imagesFolderOf, imagesRule, resolveImagesFolder } from './images'
import { WorkspaceLocations } from './locations'

const roots: string[] = []

async function tempFolder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'images-folder-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

function fakeSettings(imagesRoot?: string): SettingsService {
  const settings: Settings = {
    version: 1,
    modules: {},
    showOpenCodeAgents: true,
    disabledAvatarPacks: [],
    defaultAvatarBackground: null,
    defaultSpendMode: 'free',
    mcpServers: [],
    mcpDisabled: [],
    imagesRoot
  }
  return { read: async () => settings } as unknown as SettingsService
}

const documents = join('C:', 'Users', 'mike', 'Documents')

async function deps(imagesRoot?: string): Promise<{
  settings: SettingsService
  locations: WorkspaceLocations
}> {
  const settings = fakeSettings(imagesRoot)
  return { settings, locations: new WorkspaceLocations(documents, settings) }
}

describe('resolveImagesFolder', () => {
  it("lets a project's own images folder win over the setting", async () => {
    const project = await tempFolder()
    await mkdir(join(project, 'images'))
    const saved = await tempFolder()

    expect(await resolveImagesFolder(await deps(saved), project)).toBe(join(project, 'images'))
  })

  it('uses the saved setting over the default', async () => {
    const saved = await tempFolder()

    expect(await resolveImagesFolder(await deps(saved))).toBe(saved)
  })

  it('falls back to the default beside the other workspace folders', async () => {
    const bound = await deps()
    const info = await bound.locations.info()

    expect(await resolveImagesFolder(bound)).toBe(info.images)
  })

  it('does not treat a file named images as a project override', async () => {
    const project = await tempFolder()
    await writeFile(join(project, 'images'), 'not a folder', 'utf8')
    const bound = await deps()

    expect(await resolveImagesFolder(bound, project)).toBe((await bound.locations.info()).images)
  })

  it('ignores a saved value that is not absolute', async () => {
    const bound = await deps('relative/images')

    expect(await resolveImagesFolder(bound)).toBe((await bound.locations.info()).images)
  })

  it('binds the resolver to one layout', async () => {
    const bound = await deps()
    const images = imagesFolderOf(bound)

    expect(await images()).toBe((await bound.locations.info()).images)
  })
})

describe('imagesRule', () => {
  it('names the folder in one bullet, and says nothing without one', () => {
    expect(imagesRule(join('D:', 'Pictures'))).toBe(
      `- Save images you generate to \`${join('D:', 'Pictures')}\`.\n`
    )
    expect(imagesRule()).toBe('')
    expect(imagesRule('   ')).toBe('')
  })
})

import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ProjectRegistry } from './registry'

const roots: string[] = []

async function tempRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'projects-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('projects', () => {
  it('stores a folder and attached teams', async () => {
    const root = await tempRoot()
    const folder = join(root, 'Site')
    await mkdir(folder)
    const registry = new ProjectRegistry(join(root, 'projects.json'))
    const project = await registry.create({
      name: 'Site',
      folder,
      teams: [{ id: 'team-1', name: 'Launch crew' }]
    })

    expect(project.folder).toBe(folder)
    expect(project.teams).toEqual([{ id: 'team-1', name: 'Launch crew' }])
    expect(project.participants).toEqual([])

    const updated = await registry.update(project.id, {
      teams: [
        { id: 'team-1', name: 'Launch crew' },
        { id: 'team-2', name: 'Review crew' }
      ]
    })
    expect(updated.teams?.map((team) => team.name)).toEqual(['Launch crew', 'Review crew'])
  })

  it('creates a new project folder under a parent and initializes Git', async () => {
    const root = await tempRoot()
    const parent = join(root, 'projects')
    const registry = new ProjectRegistry(join(root, 'projects.json'))
    const project = await registry.create({
      name: 'Launch site',
      newFolder: true,
      parent
    })

    expect(project.folder.startsWith(parent)).toBe(true)
    expect(project.folder).toContain('launch-site-')
    expect((await stat(project.folder)).isDirectory()).toBe(true)
    expect(existsSync(join(project.folder, '.gitignore'))).toBe(true)
  })

  it('rejects a relative or missing folder', async () => {
    const root = await tempRoot()
    const registry = new ProjectRegistry(join(root, 'projects.json'))
    await expect(registry.create({ name: 'Bad', folder: 'relative' })).rejects.toThrow(
      'absolute path'
    )
    await expect(
      registry.create({ name: 'Missing', folder: join(root, 'missing') })
    ).rejects.toThrow('does not exist')
  })

  it('removes the record without deleting the project folder', async () => {
    const root = await tempRoot()
    const folder = join(root, 'Site')
    await mkdir(folder)
    const registry = new ProjectRegistry(join(root, 'projects.json'))
    const project = await registry.create({ name: 'Site', folder })

    expect(await registry.remove(project.id)).toEqual([])
    expect(await registry.list()).toEqual([])
    expect((await stat(folder)).isDirectory()).toBe(true)
  })
})

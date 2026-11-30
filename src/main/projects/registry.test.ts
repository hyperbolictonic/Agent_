import { mkdir, mkdtemp, rm } from 'node:fs/promises'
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
  it('stores a folder and gives participants stable handles', async () => {
    const root = await tempRoot()
    const folder = join(root, 'Site')
    await mkdir(folder)
    const registry = new ProjectRegistry(join(root, 'projects.json'))
    const project = await registry.create({
      name: 'Site',
      folder,
      participants: [
        { kind: 'agent', id: 'bot-1', name: 'Ada Lovelace' },
        { kind: 'opencode', id: 'plan', name: 'Plan' }
      ]
    })

    expect(project.folder).toBe(folder)
    expect(project.participants.map((member) => member.handle)).toEqual(['ada-lovelace', 'plan'])

    const updated = await registry.update(project.id, {
      participants: [
        { kind: 'agent', id: 'bot-1', name: 'Ada Lovelace' },
        { kind: 'agent', id: 'bot-2', name: 'Grace Hopper' }
      ]
    })
    expect(updated.participants.map((member) => member.handle)).toEqual([
      'ada-lovelace',
      'grace-hopper'
    ])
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
    const { stat } = await import('node:fs/promises')
    expect((await stat(folder)).isDirectory()).toBe(true)
  })
})

import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { CreateToolInput } from '../../shared/tool-types'
import { hashCode } from './manifest'
import { ToolStore } from './store'

const roots: string[] = []

async function tempRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'toolbox-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

/** A create request with just enough fields for the store. */
function newTool(id: string, code = 'console.log(1)\n'): CreateToolInput {
  return {
    id,
    name: 'Echo input',
    description: 'Print the input back.',
    category: 'data/format',
    tags: ['JSON'],
    runtime: 'node' as const,
    entry: 'run.mjs',
    code
  }
}

describe('ToolStore', () => {
  it('creates, reads and lists a tool at version 1', async () => {
    const root = await tempRoot()
    const store = new ToolStore(root)
    const manifest = await store.create(newTool('echo-input', 'console.log(2)\n'))

    expect(manifest.version).toBe(1)
    expect(manifest.id).toBe('echo-input')
    expect(manifest.hash).toBe(hashCode('console.log(2)\n'))
    expect(manifest.tags).toEqual(['json'])
    expect(manifest.scope).toBe('global')
    expect(await store.readCode('echo-input')).toBe('console.log(2)\n')
    expect((await store.get('echo-input'))?.name).toBe('Echo input')

    const list = await store.list()
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: 'echo-input', version: 1, archivedAt: null })
    expect(await store.get('missing')).toBeNull()
  })

  it('refuses an id that already exists or is not a slug', async () => {
    const root = await tempRoot()
    const store = new ToolStore(root)
    await store.create(newTool('echo-input'))
    await expect(store.create(newTool('echo-input'))).rejects.toThrow(/already exists/)
    await expect(store.create(newTool('../escape'))).rejects.toThrow(/slug/)
  })

  it('snapshots the old version before an update bumps it', async () => {
    const root = await tempRoot()
    const store = new ToolStore(root)
    const first = await store.create(newTool('echo-input', 'old code\n'))

    const next = await store.update({
      id: 'echo-input',
      description: 'A changed description.',
      tags: ['Images', 'img'],
      code: 'new code\n'
    })

    expect(next.version).toBe(2)
    expect(next.description).toBe('A changed description.')
    expect(next.name).toBe(first.name)
    expect(next.tags).toEqual(['image'])
    expect(next.hash).toBe(hashCode('new code\n'))
    expect(await store.readCode('echo-input')).toBe('new code\n')

    const versionFile = join(root, 'echo-input', 'versions', '1', 'tool.json')
    const snapshot = JSON.parse(await readFile(versionFile, 'utf8'))
    expect(snapshot.version).toBe(1)
    expect(snapshot.description).toBe(first.description)
    expect(await readFile(join(root, 'echo-input', 'versions', '1', 'run.mjs'), 'utf8')).toBe(
      'old code\n'
    )
  })

  it('archives without deleting, hides it from the default list and blocks runs', async () => {
    const root = await tempRoot()
    const store = new ToolStore(root)
    await store.create(newTool('echo-input'))

    const archived = await store.archive('echo-input')
    expect(archived.archivedAt).not.toBeNull()
    expect(await store.list()).toEqual([])
    expect(await store.list({ includeArchived: true })).toHaveLength(1)
    await expect(store.assertRunnable('echo-input')).rejects.toThrow(/archived/)
    expect(await store.get('echo-input')).not.toBeNull()

    const restored = await store.restore('echo-input')
    expect(restored.archivedAt).toBeNull()
    expect(await store.list()).toHaveLength(1)
    await expect(store.assertRunnable('echo-input')).resolves.toMatchObject({ id: 'echo-input' })
  })

  it('refuses unknown tools with a clear message', async () => {
    const root = await tempRoot()
    const store = new ToolStore(root)
    await expect(store.readCode('missing')).rejects.toThrow(/not found/)
    await expect(store.update({ id: 'missing' })).rejects.toThrow(/not found/)
    await expect(store.archive('missing')).rejects.toThrow(/not found/)
    await expect(store.restore('missing')).rejects.toThrow(/not found/)
    await expect(store.assertRunnable('missing')).rejects.toThrow(/not found/)
  })

  it('skips a malformed manifest instead of failing the list', async () => {
    const root = await tempRoot()
    const store = new ToolStore(root)
    await store.create(newTool('echo-input'))
    const broken = join(root, 'broken')
    await mkdir(broken)
    await writeFile(join(broken, 'tool.json'), '{ not json', 'utf8')

    expect((await store.list()).map((tool) => tool.id)).toEqual(['echo-input'])
  })
})

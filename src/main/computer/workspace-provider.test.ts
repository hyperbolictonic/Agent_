import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { WorkspaceProvider } from './workspace-provider'

const roots: string[] = []

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'workspace-provider-'))
  roots.push(root)
  await writeFile(join(root, 'AGENTS.md'), '# Chat\n', 'utf8')
  await mkdir(join(root, '.opencode', 'agents'), { recursive: true })
  await writeFile(join(root, '.opencode', 'opencode.json'), '{}\n', 'utf8')
  await writeFile(join(root, '.opencode', 'agents', 'ada.md'), '# Ada\n', 'utf8')
  await mkdir(join(root, '.git'), { recursive: true })
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('WorkspaceProvider', () => {
  it('hides dot entries by default', async () => {
    const provider = new WorkspaceProvider(await workspace())
    const names = (await provider.files.list()).map((entry) => entry.name)
    expect(names).toEqual(['AGENTS.md'])
  })

  it('exposes only the requested dot directories, including their files', async () => {
    const provider = new WorkspaceProvider(await workspace(), { includeHidden: ['.opencode'] })
    const names = (await provider.files.list()).map((entry) => entry.name)
    expect(names).toEqual(['.opencode', 'AGENTS.md'])

    const nested = await provider.files.list('.opencode/agents')
    expect(nested.map((entry) => entry.name)).toEqual(['ada.md'])
    expect(nested[0].path).toBe('.opencode/agents/ada.md')
  })

  it('rejects a path that escapes the workspace', async () => {
    const provider = new WorkspaceProvider(await workspace())
    await expect(provider.files.list('../')).rejects.toThrow('Path escapes the workspace')
  })

  it('reads a text file for the viewer', async () => {
    const root = await workspace()
    const provider = new WorkspaceProvider(root)
    const file = await provider.files.read('AGENTS.md')
    expect(file.text).toBe('# Chat\n')
    expect(file.binary).toBe(false)
    expect(file.truncated).toBe(false)
    expect(file.size).toBeGreaterThan(0)
  })

  it('refuses to read past the workspace or to read a folder', async () => {
    const root = await workspace()
    const provider = new WorkspaceProvider(root)
    await expect(provider.files.read('../AGENTS.md')).rejects.toThrow('Path escapes the workspace')
    await expect(provider.files.read('.')).rejects.toThrow('folder')
  })

  it('reports a binary file instead of decoding it', async () => {
    const root = await workspace()
    await writeFile(join(root, 'logo.bin'), Buffer.from([0, 1, 2, 3, 0]))
    const provider = new WorkspaceProvider(root)
    const file = await provider.files.read('logo.bin')
    expect(file.binary).toBe(true)
    expect(file.text).toBeNull()
  })

  it('truncates a file larger than the viewer limit', async () => {
    const root = await workspace()
    await writeFile(join(root, 'big.txt'), 'a'.repeat(600 * 1024))
    const provider = new WorkspaceProvider(root)
    const file = await provider.files.read('big.txt')
    expect(file.truncated).toBe(true)
    expect(file.text?.length).toBe(512 * 1024)
  })
})

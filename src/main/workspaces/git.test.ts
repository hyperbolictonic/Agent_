import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { initializeWorkspaceRepo } from './git'

const roots: string[] = []

async function tempRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'workspace-git-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('workspace git', () => {
  it('ignores app-managed config and hides a nested workspace from its parent repo', async () => {
    const root = await tempRoot()
    await mkdir(join(root, '.git'))
    const workspace = join(root, 'Launch crew')
    await mkdir(workspace)

    await initializeWorkspaceRepo(workspace)
    await initializeWorkspaceRepo(workspace)

    const own = await readFile(join(workspace, '.gitignore'), 'utf8')
    expect(own.trim()).toBe('.opencode/')

    const parent = await readFile(join(root, '.gitignore'), 'utf8')
    expect(parent.trim()).toBe('/Launch crew/')
  })

  it('leaves a workspace outside any repo without a parent ignore file', async () => {
    const root = await tempRoot()
    const workspace = join(root, 'Standalone')
    await mkdir(workspace)

    await initializeWorkspaceRepo(workspace)

    const own = await readFile(join(workspace, '.gitignore'), 'utf8')
    expect(own.trim()).toBe('.opencode/')
    await expect(readFile(join(root, '.gitignore'), 'utf8')).rejects.toThrow()
  })
})

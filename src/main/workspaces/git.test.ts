import { mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ensureWorkspaceRepo, initializeWorkspaceRepo } from './git'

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

  it('gives a workspace created before the git requirement its own repo', async () => {
    const root = await tempRoot()
    const workspace = join(root, 'Legacy agent')
    await mkdir(workspace)
    await expect(stat(join(workspace, '.git'))).rejects.toThrow()

    await ensureWorkspaceRepo(workspace)

    await expect(stat(join(workspace, '.git'))).resolves.toBeDefined()
    const own = await readFile(join(workspace, '.gitignore'), 'utf8')
    expect(own.trim()).toBe('.opencode/')
  })

  it('keeps an existing repo and only restores the app ignore entry', async () => {
    const root = await tempRoot()
    const workspace = join(root, 'Existing repo')
    await mkdir(join(workspace, '.git'), { recursive: true })

    await ensureWorkspaceRepo(workspace)

    const own = await readFile(join(workspace, '.gitignore'), 'utf8')
    expect(own.trim()).toBe('.opencode/')
    await ensureWorkspaceRepo(workspace)
    expect((await readFile(join(workspace, '.gitignore'), 'utf8')).trim()).toBe('.opencode/')
  })
})

import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { OsFileApi } from './provider'
import { WorkspaceProvider } from './workspace-provider'

const roots: string[] = []

/** A fake OS executor that records what main asked it to do. */
function fakeOs(
  behavior: { open?: string } = {}
): OsFileApi & { opened: string[]; shown: string[] } {
  const opened: string[] = []
  const shown: string[] = []
  return {
    opened,
    shown,
    openPath: async (path) => {
      opened.push(path)
      return behavior.open ?? ''
    },
    showItemInFolder: (path) => {
      shown.push(path)
    }
  }
}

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
  it('shows dot entries but keeps the repository out of the tree', async () => {
    const provider = new WorkspaceProvider(await workspace())
    const names = (await provider.files.list()).map((entry) => entry.name)
    expect(names).toEqual(['.opencode', 'AGENTS.md'])
  })

  it('lists the files inside a dot directory', async () => {
    const provider = new WorkspaceProvider(await workspace())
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

  it('reports size and type without reading the contents', async () => {
    const root = await workspace()
    const provider = new WorkspaceProvider(root)
    const file = await provider.files.info('AGENTS.md')
    expect(file).toMatchObject({ path: 'AGENTS.md', type: 'file', size: 7 })
    const folder = await provider.files.info('.opencode')
    expect(folder.type).toBe('directory')
  })

  it('refuses metadata for missing, escaping, or absolute paths', async () => {
    const provider = new WorkspaceProvider(await workspace(), fakeOs())
    await expect(provider.files.info('missing.md')).rejects.toThrow()
    await expect(provider.files.info(`..${sep}outside.md`)).rejects.toThrow('escapes the workspace')
    await expect(provider.files.info(join(tmpdir(), 'x.md'))).rejects.toThrow(
      'escapes the workspace'
    )
  })

  it('refuses a symlink that resolves outside the workspace', async () => {
    const root = await workspace()
    try {
      await symlink(tmpdir(), join(root, 'outside'), 'junction')
    } catch {
      return // this filesystem cannot create links; containment is covered above
    }
    const provider = new WorkspaceProvider(root, fakeOs())
    await expect(provider.files.info('outside')).rejects.toThrow('escapes the workspace')
    await expect(provider.files.open('outside')).rejects.toThrow('escapes the workspace')
    await expect(provider.files.reveal('outside')).rejects.toThrow('escapes the workspace')
  })

  it('opens only files, through the OS executor', async () => {
    const os = fakeOs()
    const provider = new WorkspaceProvider(await workspace(), os)
    await provider.files.open('AGENTS.md')
    expect(os.opened).toHaveLength(1)
    expect(os.opened[0].endsWith('AGENTS.md')).toBe(true)
    await expect(provider.files.open('.opencode')).rejects.toThrow('folder')
    await expect(provider.files.open('missing.md')).rejects.toThrow()
  })

  it('surfaces the OS failure string when opening fails', async () => {
    const provider = new WorkspaceProvider(await workspace(), fakeOs({ open: 'No association' }))
    await expect(provider.files.open('AGENTS.md')).rejects.toThrow('No association')
  })

  it('reveals files and folders selected in their parent', async () => {
    const os = fakeOs()
    const provider = new WorkspaceProvider(await workspace(), os)
    await provider.files.reveal('AGENTS.md')
    await provider.files.reveal('.opencode')
    expect(os.shown).toHaveLength(2)
    expect(os.shown[0].endsWith('AGENTS.md')).toBe(true)
  })

  it('refuses OS actions when no executor is wired', async () => {
    const provider = new WorkspaceProvider(await workspace())
    await expect(provider.files.open('AGENTS.md')).rejects.toThrow('unavailable')
    await expect(provider.files.reveal('AGENTS.md')).rejects.toThrow('unavailable')
  })
})

import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { loadProxyKey } from './proxy-key'

const roots: string[] = []

async function tempFolder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'proxy-key-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('loadProxyKey', () => {
  it('mints a 32-byte hex key the first time', async () => {
    const file = join(await tempFolder(), 'mcp-proxy-key')

    const key = await loadProxyKey(file)

    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect((await readFile(file, 'utf8')).trim()).toBe(key)
  })

  it('reuses the key a previous run wrote, so a surviving client keeps working', async () => {
    const file = join(await tempFolder(), 'mcp-proxy-key')

    const first = await loadProxyKey(file)
    const second = await loadProxyKey(file)

    expect(second).toBe(first)
  })

  it('replaces a file that does not hold a key', async () => {
    const file = join(await tempFolder(), 'mcp-proxy-key')
    await writeFile(file, 'not a key\n', 'utf8')

    const key = await loadProxyKey(file)

    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect((await readFile(file, 'utf8')).trim()).toBe(key)
  })
})

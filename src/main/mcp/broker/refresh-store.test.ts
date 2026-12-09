import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RefreshTokenStore, type RefreshCipher } from './refresh-store'

/** A cipher that marks its output, so a test can see what reached the disk. */
const cipher = (available = true): RefreshCipher => ({
  available: async () => available,
  encrypt: async (text) => Buffer.from(`enc:${text}`),
  decrypt: async (data) => {
    const text = data.toString()
    if (!text.startsWith('enc:')) throw new Error('not ours')
    return text.slice(4)
  }
})

async function store(available = true): Promise<{ store: RefreshTokenStore; file: string }> {
  const dir = await mkdtemp(join(tmpdir(), 'broker-refresh-'))
  const file = join(dir, 'refresh.json')
  return { store: new RefreshTokenStore(file, cipher(available)), file }
}

describe('RefreshTokenStore', () => {
  it('round-trips a token through the cipher, never in plaintext', async () => {
    const { store: tokens, file } = await store()

    await tokens.write('gmail', 'rt-secret')

    expect(await tokens.read('gmail')).toBe('rt-secret')
    const onDisk = await readFile(file, 'utf8')
    expect(onDisk).not.toContain('rt-secret')
    expect(onDisk).toContain(Buffer.from('enc:rt-secret').toString('base64'))
  })

  it('keeps the token in memory only when no keychain is available', async () => {
    const { store: tokens, file } = await store(false)

    await tokens.write('gmail', 'rt-secret')

    expect(await tokens.read('gmail')).toBe('rt-secret')
    const onDisk = await readFile(file, 'utf8').catch(() => '')
    expect(onDisk).not.toContain('rt-secret')
  })

  it('reports a token it cannot decrypt as absent, so the caller re-authorises', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'broker-refresh-'))
    const file = join(dir, 'refresh.json')
    const writing = new RefreshTokenStore(file, cipher())
    await writing.write('gmail', 'rt')
    // A different cipher cannot read what the first one wrote.
    const reading = new RefreshTokenStore(file, {
      available: async () => true,
      encrypt: async () => Buffer.from('x'),
      decrypt: async () => {
        throw new Error('nope')
      }
    })

    expect(await reading.read('gmail')).toBeNull()
    expect(await reading.has('gmail')).toBe(false)
  })

  it('lists the servers holding a token, including memory-only ones', async () => {
    const { store: tokens } = await store(false)
    await tokens.write('gmail', 'a')
    await tokens.write('drive', 'b')

    expect(await tokens.servers()).toEqual(['drive', 'gmail'])
  })

  it('forgets a token on sign-out', async () => {
    const { store: tokens } = await store()
    await tokens.write('gmail', 'rt')
    await tokens.remove('gmail')

    expect(await tokens.read('gmail')).toBeNull()
    expect(await tokens.servers()).toEqual([])
  })
})

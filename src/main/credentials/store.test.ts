import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { CredentialStore, type SecretCipher } from './store'

const roots: string[] = []

async function tempFile(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'mcp-credentials-'))
  roots.push(root)
  return join(root, 'credentials.json')
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

/** A reversible stand-in for safeStorage, optionally unavailable. */
class FakeCipher implements SecretCipher {
  constructor(private readonly enabled = true) {}

  async available(): Promise<boolean> {
    return this.enabled
  }

  async encrypt(text: string): Promise<Buffer> {
    return Buffer.from(`enc:${text}`, 'utf8')
  }

  async decrypt(data: Buffer): Promise<string> {
    return data.toString('utf8').replace(/^enc:/, '')
  }
}

describe('CredentialStore', () => {
  it('saves, lists and reads a secret without writing it to disk', async () => {
    const file = await tempFile()
    const store = new CredentialStore(file, new FakeCipher())

    const saved = await store.save({
      provider: 'google',
      label: 'Google',
      clientId: 'client-1',
      secret: 'shh'
    })

    expect(saved).toMatchObject({
      provider: 'google',
      label: 'Google',
      source: 'local',
      clientId: 'client-1',
      hasSecret: true,
      persisted: true
    })
    expect(saved.id).toBeTruthy()
    expect(await store.list()).toEqual([saved])
    expect(await store.has(saved.id)).toBe(true)
    expect(await store.secret(saved.id)).toEqual({ clientId: 'client-1', secret: 'shh' })
    expect(await readFile(file, 'utf8')).not.toContain('shh')
  })

  it('replaces a profile when saved with an existing id', async () => {
    const store = new CredentialStore(await tempFile(), new FakeCipher())
    await store.save({
      id: 'google',
      provider: 'google',
      label: 'Old',
      clientId: 'a',
      secret: 'one'
    })

    const replaced = await store.save({
      id: 'google',
      provider: 'google',
      label: 'New',
      clientId: 'b',
      secret: 'two'
    })

    expect(await store.list()).toHaveLength(1)
    expect(replaced).toMatchObject({ id: 'google', label: 'New', clientId: 'b' })
    expect(await store.secret('google')).toEqual({ clientId: 'b', secret: 'two' })
  })

  it('removes a credential and reports missing ones clearly', async () => {
    const store = new CredentialStore(await tempFile(), new FakeCipher())
    await store.save({
      id: 'google',
      provider: 'google',
      label: 'Google',
      clientId: 'a',
      secret: 's'
    })

    await store.remove('google')

    expect(await store.list()).toEqual([])
    expect(await store.has('google')).toBe(false)
    await expect(store.secret('google')).rejects.toThrow(/No credential stored/)
    await expect(store.secret('missing')).rejects.toThrow(/No credential stored/)
  })

  it('keeps the secret in memory when the keychain is unavailable', async () => {
    const file = await tempFile()
    const store = new CredentialStore(file, new FakeCipher(false))

    const saved = await store.save({
      provider: 'google',
      label: 'Google',
      clientId: 'client-1',
      secret: 'memory-only'
    })

    expect(saved).toMatchObject({ hasSecret: true, persisted: false })
    const raw = await readFile(file, 'utf8')
    expect(raw).not.toContain('memory-only')
    expect(raw).not.toContain('cipher')
    expect(await store.has(saved.id)).toBe(true)
    expect(await store.secret(saved.id)).toEqual({ clientId: 'client-1', secret: 'memory-only' })

    // A new process cannot recover it.
    const later = new CredentialStore(file, new FakeCipher(false))
    expect(await later.has(saved.id)).toBe(false)
    await expect(later.secret(saved.id)).rejects.toThrow(/no longer available/)
  })
})

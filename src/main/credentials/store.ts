import { randomUUID } from 'node:crypto'
import type { CredentialProfile, SaveCredentialInput } from '../../shared/oauth'
import { JsonStore } from '../storage/json-store'

/** Encryption the store needs; injected so tests need no Electron. */
export interface SecretCipher {
  available(): Promise<boolean>
  encrypt(text: string): Promise<Buffer>
  decrypt(data: Buffer): Promise<string>
}

/** One credential's metadata plus, when persisted, the encrypted secret. */
interface StoredCredential {
  provider: 'google'
  label: string
  source: 'local' | 'managed'
  clientId: string
  /** Base64 of the safeStorage ciphertext; absent when only in memory. */
  cipher?: string
}

interface CredentialFile {
  entries: Record<string, StoredCredential>
}

/**
 * When to use: fall back to an app-stored OAuth client when the env vars a
 * server names are not set. Secrets go through the OS keychain or, when it is
 * unavailable, stay in memory for this process only; never plaintext on disk.
 */
export class CredentialStore {
  private readonly store: JsonStore<CredentialFile>
  private readonly memory = new Map<string, string>()

  constructor(
    file: string,
    private readonly cipher: SecretCipher
  ) {
    this.store = new JsonStore<CredentialFile>(file, () => ({ entries: {} }))
  }

  /** Every stored credential, without its secret. */
  async list(): Promise<CredentialProfile[]> {
    const file = await this.store.read()
    return Object.entries(file.entries)
      .map(([id, entry]) => this.profile(id, entry))
      .sort((a, b) => a.id.localeCompare(b.id))
  }

  /** Create or replace one credential; a generated id is returned when absent. */
  async save(input: SaveCredentialInput): Promise<CredentialProfile> {
    const id = input.id ?? randomUUID()
    const available = await this.cipher.available()
    const entry: StoredCredential = {
      provider: input.provider,
      label: input.label,
      source: 'local',
      clientId: input.clientId
    }
    if (available) {
      const encrypted = await this.cipher.encrypt(input.secret)
      entry.cipher = encrypted.toString('base64')
      this.memory.delete(id)
    } else {
      this.memory.set(id, input.secret)
    }

    const file = await this.store.read()
    file.entries[id] = entry
    await this.store.write(file)
    return this.profile(id, entry)
  }

  /** Remove one credential and any secret held for it in memory. */
  async remove(id: string): Promise<void> {
    const file = await this.store.read()
    if (file.entries[id]) {
      delete file.entries[id]
      await this.store.write(file)
    }
    this.memory.delete(id)
  }

  /** The client id and plaintext secret for one credential. */
  async secret(id: string): Promise<{ clientId: string; secret: string }> {
    const entry = (await this.store.read()).entries[id]
    if (!entry) throw new Error(`No credential stored with id "${id}"`)
    const secret = await this.secretFor(id, entry)
    if (secret === null) {
      throw new Error(`The secret for credential "${id}" is no longer available; enter it again`)
    }
    return { clientId: entry.clientId, secret }
  }

  /** Whether a credential exists and still has a readable secret. */
  async has(id: string): Promise<boolean> {
    const entry = (await this.store.read()).entries[id]
    return entry ? (await this.secretFor(id, entry)) !== null : false
  }

  /** The secret from the keychain, or the process memory map, or null. */
  private async secretFor(id: string, entry: StoredCredential): Promise<string | null> {
    if (!entry.cipher) return this.memory.get(id) ?? null
    try {
      return await this.cipher.decrypt(Buffer.from(entry.cipher, 'base64'))
    } catch {
      return null
    }
  }

  /** Project stored metadata onto the profile the rest of the app sees. */
  private profile(id: string, entry: StoredCredential): CredentialProfile {
    return {
      id,
      provider: entry.provider,
      label: entry.label,
      source: entry.source,
      clientId: entry.clientId,
      hasSecret: Boolean(entry.cipher) || this.memory.has(id),
      persisted: Boolean(entry.cipher)
    }
  }
}

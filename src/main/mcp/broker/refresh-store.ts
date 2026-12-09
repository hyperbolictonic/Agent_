import { JsonStore } from '../../storage/json-store'

/** Encryption the store needs; injected so tests need no Electron. */
export interface RefreshCipher {
  available(): Promise<boolean>
  encrypt(text: string): Promise<Buffer>
  decrypt(data: Buffer): Promise<string>
}

interface RefreshFile {
  /** Base64 safeStorage ciphertext per server; never plaintext. */
  entries: Record<string, string>
}

/**
 * When to use: keep one MCP server's refresh token between runs. The token is
 * the only durable secret the broker holds, so it goes through the OS keychain
 * and, where none is available, stays in memory for this process instead of
 * being written in plaintext.
 */
export class RefreshTokenStore {
  private readonly store: JsonStore<RefreshFile>
  private readonly memory = new Map<string, string>()

  constructor(
    file: string,
    private readonly cipher: RefreshCipher
  ) {
    this.store = new JsonStore<RefreshFile>(file, () => ({ entries: {} }))
  }

  /** The refresh token for a server, or null when none is readable. */
  async read(server: string): Promise<string | null> {
    const file = await this.store.read()
    const cipher = file.entries[server]
    if (!cipher) return this.memory.get(server) ?? null
    try {
      return await this.cipher.decrypt(Buffer.from(cipher, 'base64'))
    } catch {
      // An unreadable cipher is a lost token, not a crash: the caller re-authorises.
      return null
    }
  }

  /** Whether a token exists and can still be decrypted. */
  async has(server: string): Promise<boolean> {
    return (await this.read(server)) !== null
  }

  /** Store a token, encrypted when the machine has a keychain. */
  async write(server: string, token: string): Promise<void> {
    const file = await this.store.read()
    if (await this.cipher.available()) {
      file.entries[server] = (await this.cipher.encrypt(token)).toString('base64')
      this.memory.delete(server)
    } else {
      // No keychain: keep it for this run only, and leave nothing on disk.
      delete file.entries[server]
      this.memory.set(server, token)
    }
    await this.store.write(file)
  }

  /** Forget a server's token, on sign-out or after the provider rejects it. */
  async remove(server: string): Promise<void> {
    const file = await this.store.read()
    if (file.entries[server]) {
      delete file.entries[server]
      await this.store.write(file)
    }
    this.memory.delete(server)
  }

  /** Which servers currently hold a token, for status without decrypting. */
  async servers(): Promise<string[]> {
    const file = await this.store.read()
    const names = new Set([...Object.keys(file.entries), ...this.memory.keys()])
    return [...names].sort()
  }
}

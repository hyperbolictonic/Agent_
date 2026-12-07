import { safeStorage } from 'electron'
import type { SecretCipher } from './store'

/**
 * When to use: production wiring of the credential store. This is the only
 * module that touches Electron's OS-keychain encryption.
 */
export class SafeStorageCipher implements SecretCipher {
  async available(): Promise<boolean> {
    return safeStorage.isAsyncEncryptionAvailable()
  }

  async encrypt(text: string): Promise<Buffer> {
    if (!(await this.available())) throw new Error('The OS keychain is not available')
    return safeStorage.encryptStringAsync(text)
  }

  async decrypt(data: Buffer): Promise<string> {
    const { result } = await safeStorage.decryptStringAsync(data)
    return result
  }
}

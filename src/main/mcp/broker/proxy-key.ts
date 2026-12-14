import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'

/** Bytes in a key: long enough that guessing one is pointless. */
const KEY_BYTES = 32

/** A key this module wrote: 32 random bytes as hex. */
const KEY_PATTERN = /^[0-9a-f]{64}$/

/**
 * The proxy's caller key, stable across runs.
 *
 * It must not change between launches. `opencode serve` outlives the app, and a
 * client started against the previous key keeps sending it after a restart, so a
 * fresh key would answer 403 to every call until that client is restarted too.
 * The key lives beside the refresh tokens; deleting the file is what rotates it,
 * and the config is rewritten with the new one on the next start.
 */
export async function loadProxyKey(file: string): Promise<string> {
  try {
    const existing = (await readFile(file, 'utf8')).trim()
    if (KEY_PATTERN.test(existing)) return existing
  } catch {
    // Missing or unreadable: mint one below.
  }
  const key = randomBytes(KEY_BYTES).toString('hex')
  await writeFile(file, `${key}\n`, { encoding: 'utf8', mode: 0o600 })
  return key
}

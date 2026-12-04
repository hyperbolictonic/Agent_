import { sep } from 'node:path'

/**
 * True when a real path stays inside its real root (or is the root itself).
 * Both paths must already be resolved through `realpath`, so this check sees
 * through symlinks and case differences the lexical resolve cannot.
 */
export function insideRoot(realRoot: string, realTarget: string): boolean {
  if (realTarget === realRoot) return true
  return realTarget.startsWith(`${realRoot}${sep}`)
}

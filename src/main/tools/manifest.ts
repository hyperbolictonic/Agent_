import { createHash } from 'node:crypto'
import { dirname, extname, resolve } from 'node:path'
import type { ToolManifest, ToolRuntime, ToolSummary } from '../../shared/tool-types'

/** The only id shape a tool folder may use; the folder name equals the id. */
const ID_RULE = /^[a-z0-9][a-z0-9-]{1,63}$/

/** Entry extensions executed by Electron's bundled Node. */
const NODE_EXTENSIONS = new Set(['.mjs', '.js', '.cjs'])

/** Entry extensions executed by the platform shell. */
const SHELL_EXTENSIONS = new Set(['.ps1', '.sh', '.cmd', '.bat'])

/** The resolved locations of one tool inside the tools root. */
export interface ToolPaths {
  dir: string
  manifest: string
  entry: (name: string) => string
  versions: string
}

/** The sha256 of a tool's entry code, hex, recorded on the manifest and each run. */
export function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex')
}

/** Refuse an id that is not a slug, naming the rule in the error. */
export function assertToolID(id: string): void {
  if (!ID_RULE.test(id)) {
    throw new Error(
      `Tool id "${id}" is not a slug. Use 2-64 lowercase letters, digits or dashes, starting with a letter or digit.`
    )
  }
}

/** Refuse an entry that is not a bare file name with a supported script extension. */
export function assertEntry(entry: string): void {
  const name = entry.trim()
  if (!name || name !== entry) throw new Error('Tool entry must be a file name without padding.')
  if (name.includes('/') || name.includes('\\') || name.includes('..') || /^[A-Za-z]:/.test(name)) {
    throw new Error(`Tool entry "${entry}" must be a file name inside the tool folder, not a path.`)
  }
  const extension = extname(name).toLowerCase()
  if (!NODE_EXTENSIONS.has(extension) && !SHELL_EXTENSIONS.has(extension)) {
    throw new Error(`Tool entry "${entry}" must end in .mjs, .js, .cjs, .ps1, .sh, .cmd or .bat.`)
  }
}

/** The runtime an entry file's extension implies. */
export function runtimeForEntry(entry: string): ToolRuntime {
  assertEntry(entry)
  return NODE_EXTENSIONS.has(extname(entry).toLowerCase()) ? 'node' : 'shell'
}

/** Refuse an entry whose extension disagrees with the declared runtime. */
export function assertEntryRuntime(entry: string, runtime: ToolRuntime): void {
  const implied = runtimeForEntry(entry)
  if (implied !== runtime) {
    const expected = implied === 'node' ? '.mjs, .js or .cjs' : '.ps1, .sh, .cmd or .bat'
    throw new Error(`A ${runtime} tool entry must end in ${expected}, but "${entry}" does not.`)
  }
}

/** Resolve a tool's folder, manifest, entry paths and version history folder. */
export function toolPaths(root: string, id: string): ToolPaths {
  assertToolID(id)
  const dir = resolve(root, id)
  return {
    dir,
    manifest: resolve(dir, 'tool.json'),
    entry: (name: string) => {
      assertEntry(name)
      const target = resolve(dir, name)
      if (dirname(target) !== dir) {
        throw new Error(`Tool entry "${name}" must stay inside the tool folder.`)
      }
      return target
    },
    versions: resolve(dir, 'versions')
  }
}

/** Check that a parsed tool.json carries every field the runner and UI rely on. */
export function isToolManifest(value: unknown): value is ToolManifest {
  if (!value || typeof value !== 'object') return false
  const manifest = value as Partial<ToolManifest>
  return (
    typeof manifest.id === 'string' &&
    ID_RULE.test(manifest.id) &&
    typeof manifest.name === 'string' &&
    typeof manifest.description === 'string' &&
    typeof manifest.category === 'string' &&
    Array.isArray(manifest.tags) &&
    (manifest.runtime === 'node' || manifest.runtime === 'shell') &&
    typeof manifest.entry === 'string' &&
    Boolean(manifest.inputs) &&
    typeof manifest.inputs === 'object' &&
    (manifest.output === 'text' || manifest.output === 'json') &&
    typeof manifest.version === 'number' &&
    Number.isInteger(manifest.version) &&
    manifest.version >= 1 &&
    typeof manifest.hash === 'string' &&
    (manifest.scope === 'global' || manifest.scope === 'project') &&
    Array.isArray(manifest.dependencies) &&
    Array.isArray(manifest.secrets) &&
    typeof manifest.createdAt === 'number' &&
    typeof manifest.updatedAt === 'number' &&
    (manifest.archivedAt === null || typeof manifest.archivedAt === 'number')
  )
}

/** Project a manifest onto the short list row without touching its code. */
export function toSummary(manifest: ToolManifest): ToolSummary {
  return {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    category: manifest.category,
    tags: manifest.tags,
    runtime: manifest.runtime,
    version: manifest.version,
    archivedAt: manifest.archivedAt,
    updatedAt: manifest.updatedAt,
    usage: null
  }
}

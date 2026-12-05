import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ToolManifest } from '../../shared/tool-types'
import {
  assertEntry,
  assertEntryRuntime,
  assertToolID,
  hashCode,
  runtimeForEntry,
  toSummary,
  toolPaths
} from './manifest'

/** A minimal valid manifest for summary projection tests. */
function manifest(): ToolManifest {
  return {
    id: 'image-resize',
    name: 'Resize an image',
    description: 'Resize one image.',
    category: 'image/transform',
    tags: ['image', 'resize'],
    runtime: 'node',
    entry: 'run.mjs',
    inputs: { type: 'object', required: [], properties: {} },
    output: 'text',
    version: 3,
    hash: 'abc',
    scope: 'global',
    dependencies: [],
    secrets: [],
    createdAt: 1,
    updatedAt: 2,
    archivedAt: null
  }
}

describe('hashCode', () => {
  it('is a stable sha256 hex digest', () => {
    const first = hashCode('console.log(1)\n')
    expect(first).toMatch(/^[0-9a-f]{64}$/)
    expect(hashCode('console.log(1)\n')).toBe(first)
    expect(hashCode('console.log(2)\n')).not.toBe(first)
  })
})

describe('assertToolID', () => {
  it('accepts slugs', () => {
    expect(() => assertToolID('image-resize')).not.toThrow()
    expect(() => assertToolID('ab')).not.toThrow()
    expect(() => assertToolID('tool2')).not.toThrow()
  })

  it('refuses paths, spaces, capitals and wrong lengths', () => {
    for (const id of ['Image', 'a', '-lead', 'a b', '../escape', 'x'.repeat(65)]) {
      expect(() => assertToolID(id)).toThrow(/slug/)
    }
  })
})

describe('assertEntry', () => {
  it('accepts a bare supported script name', () => {
    for (const entry of [
      'run.mjs',
      'run.js',
      'run.cjs',
      'run.ps1',
      'run.sh',
      'run.cmd',
      'run.bat'
    ]) {
      expect(() => assertEntry(entry)).not.toThrow()
    }
  })

  it('rejects paths and traversal', () => {
    for (const entry of [
      'sub/run.mjs',
      'sub\\run.mjs',
      '..\\run.mjs',
      '../run.mjs',
      'run.mjs/..'
    ]) {
      expect(() => assertEntry(entry)).toThrow(/file name/)
    }
  })

  it('rejects unsupported extensions and missing names', () => {
    for (const entry of ['run.exe', 'run', 'run.py', '']) {
      expect(() => assertEntry(entry)).toThrow()
    }
  })
})

describe('runtimeForEntry', () => {
  it('derives the runtime from the extension', () => {
    expect(runtimeForEntry('run.mjs')).toBe('node')
    expect(runtimeForEntry('run.js')).toBe('node')
    expect(runtimeForEntry('run.cjs')).toBe('node')
    expect(runtimeForEntry('run.ps1')).toBe('shell')
    expect(runtimeForEntry('run.sh')).toBe('shell')
    expect(runtimeForEntry('run.cmd')).toBe('shell')
    expect(runtimeForEntry('run.bat')).toBe('shell')
  })
})

describe('assertEntryRuntime', () => {
  it('accepts agreement and refuses a mismatch', () => {
    expect(() => assertEntryRuntime('run.mjs', 'node')).not.toThrow()
    expect(() => assertEntryRuntime('run.ps1', 'shell')).not.toThrow()
    expect(() => assertEntryRuntime('run.mjs', 'shell')).toThrow(/shell tool entry/)
    expect(() => assertEntryRuntime('run.sh', 'node')).toThrow(/node tool entry/)
  })
})

describe('toolPaths', () => {
  it('resolves the folder, manifest and versions inside the root', () => {
    const root = resolve('tools')
    const paths = toolPaths(root, 'image-resize')
    expect(paths.dir).toBe(resolve(root, 'image-resize'))
    expect(paths.manifest).toBe(resolve(paths.dir, 'tool.json'))
    expect(paths.versions).toBe(resolve(paths.dir, 'versions'))
    expect(paths.entry('run.mjs')).toBe(resolve(paths.dir, 'run.mjs'))
  })

  it('refuses an entry that escapes the tool folder', () => {
    const paths = toolPaths(resolve('tools'), 'image-resize')
    expect(() => paths.entry('../run.mjs')).toThrow()
    expect(() => paths.entry('sub/run.mjs')).toThrow()
  })
})

describe('toSummary', () => {
  it('keeps the list fields and drops code-facing detail', () => {
    const summary = toSummary(manifest())
    expect(summary).toEqual({
      id: 'image-resize',
      name: 'Resize an image',
      description: 'Resize one image.',
      category: 'image/transform',
      tags: ['image', 'resize'],
      runtime: 'node',
      version: 3,
      archivedAt: null,
      updatedAt: 2,
      usage: null
    })
  })
})

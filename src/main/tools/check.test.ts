import { describe, expect, it } from 'vitest'
import type { ToolManifest } from '../../shared/tool-types'
import { checkTool } from './check'

const BASE: Omit<ToolManifest, 'id'> = {
  name: 'Untitled tool',
  description: 'A tool used by the check tests.',
  category: 'data/format',
  tags: [],
  runtime: 'node',
  entry: 'run.mjs',
  inputs: { type: 'object', required: [], properties: {} },
  output: 'text',
  version: 1,
  hash: 'sha256:0',
  scope: 'global',
  dependencies: [],
  secrets: [],
  createdAt: 1,
  updatedAt: 1,
  archivedAt: null
}

/** Build a complete manifest from the shared defaults plus the test's patches. */
function manifest(id: string, patch: Partial<ToolManifest> = {}): ToolManifest {
  return { ...BASE, id, ...patch }
}

const RESIZE = manifest('image-resize', {
  name: 'Resize image',
  description: 'Shrink a picture to exact dimensions.',
  category: 'image/transform',
  tags: ['resize', 'image', 'png']
})

const LONG_DESCRIPTION =
  'Resize one image to exact pixel dimensions, print the output path, and keep ' +
  'the aspect ratio when the caller asks for it.'

describe('checkTool', () => {
  it('reuses a tool compared with its own name and a long description', () => {
    const result = checkTool('Resize image', LONG_DESCRIPTION, [RESIZE])

    expect(result.verdict).toBe('reuse')
    expect(result.score).toBe(1)
    expect(result.matches.filter((match) => match.summary.id === 'image-resize')).toHaveLength(1)
  })

  it('reuses the same name even when the description is different', () => {
    const result = checkTool('Resize image', 'Batch thumbnails overnight.', [RESIZE])

    expect(result.verdict).toBe('reuse')
    expect(result.score).toBe(1)
  })

  it('calls a related name ambiguous', () => {
    const result = checkTool('resize png files', undefined, [RESIZE])

    expect(result.verdict).toBe('ambiguous')
    expect(result.score).toBeGreaterThanOrEqual(0.35)
    expect(result.score).toBeLessThan(0.7)
  })

  it('calls an unrelated name new', () => {
    const result = checkTool('send an email digest', undefined, [RESIZE])

    expect(result.verdict).toBe('new')
    expect(result.score).toBe(0)
    expect(result.matches).toEqual([])
  })

  it('keeps a name-only exact tag match at 1.0', () => {
    const result = checkTool('resize', undefined, [RESIZE])

    expect(result.verdict).toBe('reuse')
    expect(result.score).toBe(1)
    expect(result.matches[0].summary.id).toBe('image-resize')
  })

  it('suggests the matching category and the vocabulary tags it saw', () => {
    const result = checkTool('resize image batch', 'Thumbnail a picture.', [RESIZE])

    expect(result.suggestedCategory).toEqual({ id: 'image/transform', label: 'Image transform' })
    expect(result.suggestedTags).toEqual(['image', 'resize'])
  })

  it('returns no suggestions when nothing matches the seeded vocabulary', () => {
    const result = checkTool('unrelated task', undefined, [])

    expect(result.verdict).toBe('new')
    expect(result.matches).toEqual([])
    expect(result.suggestedCategory).toBeNull()
    expect(result.suggestedTags).toEqual([])
  })

  it('does not suggest tags or categories from archived tools', () => {
    const archived = manifest('old-image', {
      name: 'Old image tool',
      category: 'image/analyze',
      tags: ['ocr'],
      archivedAt: 2
    })
    const result = checkTool('resize image batch', undefined, [RESIZE, archived])

    expect(result.suggestedTags).toEqual(['image', 'resize'])
    expect(result.matches.map((match) => match.summary.id)).toEqual(['image-resize'])
  })
})

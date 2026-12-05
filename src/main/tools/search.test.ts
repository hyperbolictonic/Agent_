import { describe, expect, it } from 'vitest'
import type { ToolManifest } from '../../shared/tool-types'
import { searchTools } from './search'

const BASE: Omit<ToolManifest, 'id'> = {
  name: 'Untitled tool',
  description: 'A tool used by the search tests.',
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

/** The image tool every fuzzy case compares against. */
function resizeTool(patch: Partial<ToolManifest> = {}): ToolManifest {
  return manifest('image-resize', {
    name: 'Resize image batch',
    description: 'Shrink one picture to exact dimensions and print the path.',
    category: 'image/transform',
    tags: ['resize', 'image', 'thumbnail'],
    updatedAt: 10,
    ...patch
  })
}

describe('searchTools', () => {
  it('scores an exact tag match at 1.0 and names the field', () => {
    const [hit] = searchTools('resize', [resizeTool()])

    expect(hit.score).toBe(1)
    expect(hit.reasons).toContain('tag:resize')
  })

  it('scores a multi-term name-only match at 0.75', () => {
    const tool = manifest('image-resize', {
      name: 'Resize image batch',
      description: 'Process a folder of files.',
      tags: []
    })
    const [hit] = searchTools('resize image', [tool])

    expect(hit.score).toBe(0.75)
    expect(hit.reasons).toEqual(['name:resize', 'name:image'])
  })

  it('keeps a description-only match below the ambiguous threshold', () => {
    const tool = manifest('nightly-batch', {
      name: 'Nightly job',
      description: 'Runs a batch over the queue.',
      tags: []
    })
    const [hit] = searchTools('batch', [tool])

    expect(hit.score).toBe(0.25)
    expect(hit.score).toBeLessThan(0.35)
    expect(hit.reasons).toEqual(['description:batch'])
  })

  it('scores a tag plus a description term as related', () => {
    const tool = manifest('image-convert', {
      name: 'Image converter',
      description: 'Convert image formats including png.',
      tags: ['resize']
    })
    const [hit] = searchTools('resize png', [tool])

    expect(hit.score).toBeGreaterThanOrEqual(0.35)
    expect(hit.score).toBeLessThanOrEqual(0.7)
    expect(hit.score).toBe(0.625)
  })

  it('filters to one category regardless of the query text', () => {
    const image = resizeTool()
    const data = manifest('csv-parse', {
      name: 'Parse CSV',
      description: 'Read a csv file into rows.',
      category: 'data/parse',
      tags: ['csv']
    })

    const hits = searchTools('image csv', [image, data], { category: 'image/transform' })

    expect(hits.map((hit) => hit.manifest.id)).toEqual(['image-resize'])
  })

  it('treats multiple tag filters as OR', () => {
    const resize = resizeTool()
    const png = manifest('png-check', {
      name: 'Check png header',
      description: 'Read the header of a png file.',
      category: 'files/inspect',
      tags: ['png']
    })
    const other = manifest('csv-parse', { name: 'Parse CSV', tags: ['csv'] })

    const hits = searchTools('', [resize, png, other], { tags: ['resize', 'png'] })

    expect(hits.map((hit) => hit.manifest.id).sort()).toEqual(['image-resize', 'png-check'])
  })

  it('excludes archived tools unless asked', () => {
    const archived = resizeTool({ archivedAt: 5 })

    expect(searchTools('resize', [archived])).toEqual([])
    expect(searchTools('resize', [archived], { includeArchived: true })).toHaveLength(1)
  })

  it('reads #tag and category: query syntax', () => {
    const resize = resizeTool()
    const other = manifest('image-ocr', {
      name: 'OCR an image',
      description: 'Read text out of an image.',
      category: 'image/analyze',
      tags: ['ocr', 'image']
    })

    const byTag = searchTools('#resize', [resize, other])
    expect(byTag.map((hit) => hit.manifest.id)).toEqual(['image-resize'])

    const byCategory = searchTools('category:image/transform', [resize, other])
    expect(byCategory.map((hit) => hit.manifest.id)).toEqual(['image-resize'])
  })

  it('folds plurals and aliases through the tag normaliser', () => {
    const tool = manifest('image-resize', {
      name: 'Resize image batch',
      description: 'Shrink one picture.',
      tags: ['image', 'resize']
    })
    const [hit] = searchTools('pictures', [tool])

    expect(hit.score).toBe(1)
    expect(hit.manifest.id).toBe('image-resize')
  })

  it('returns nothing for an empty query or a filter that matches nothing', () => {
    expect(searchTools('', [resizeTool()])).toEqual([])
    expect(searchTools('the a of', [resizeTool()])).toEqual([])
    expect(searchTools('#missing', [resizeTool()])).toEqual([])
  })

  it('ranks by score, then by the newest edit', () => {
    const weaker = manifest('weaker', {
      name: 'Nightly batch',
      description: 'Runs a batch over the queue.',
      tags: []
    })
    const stronger = resizeTool({ updatedAt: 1 })

    const hits = searchTools('resize batch', [weaker, stronger])
    expect(hits[0].manifest.id).toBe('image-resize')

    const older = resizeTool({ id: 'older', updatedAt: 1 })
    const newer = resizeTool({ id: 'newer', updatedAt: 99 })
    expect(searchTools('resize', [older, newer]).map((hit) => hit.manifest.id)).toEqual([
      'newer',
      'older'
    ])
  })
})

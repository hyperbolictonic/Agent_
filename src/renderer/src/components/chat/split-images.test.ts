import { describe, expect, it } from 'vitest'
import { groupMarkdownImages, splitMarkdownImages, type MarkdownBlock } from './split-images'

/** Six images a reply shows one per line, the way an agent lists its examples. */
const EXAMPLES = [
  'gallery-wide.svg',
  'gallery-tall.svg',
  'gallery-square.svg',
  'gallery-banner.svg',
  'gallery-portrait.svg',
  'gallery-panorama.svg'
]

/** The blocks one reply's text groups into. */
function blocksOf(text: string): MarkdownBlock[] {
  return groupMarkdownImages(splitMarkdownImages(text))
}

describe('groupMarkdownImages', () => {
  it('merges six images on their own lines into one gallery', () => {
    const text = EXAMPLES.map((name) => `![](${name})`).join('\n\n')

    expect(blocksOf(text)).toEqual([
      { kind: 'gallery', images: EXAMPLES.map((src) => ({ src, alt: '' })) }
    ])
  })

  it('keeps a run of one as a gallery, and prose between two images as text', () => {
    expect(blocksOf('![](a.png) and ![](b.png)')).toEqual([
      { kind: 'gallery', images: [{ src: 'a.png', alt: '' }] },
      { kind: 'text', text: ' and ' },
      { kind: 'gallery', images: [{ src: 'b.png', alt: '' }] }
    ])
  })

  it('keeps prose between images as its own block, so they stay two galleries', () => {
    expect(blocksOf('![](a.png)\n\nHere it is.\n\n![](b.png)')).toEqual([
      { kind: 'gallery', images: [{ src: 'a.png', alt: '' }] },
      { kind: 'text', text: '\n\nHere it is.\n\n' },
      { kind: 'gallery', images: [{ src: 'b.png', alt: '' }] }
    ])
  })

  it('makes a lone image a one-item gallery', () => {
    expect(blocksOf('![](only.png)')).toEqual([
      { kind: 'gallery', images: [{ src: 'only.png', alt: '' }] }
    ])
  })

  it('keeps the whitespace at a run’s edges and drops the whitespace between', () => {
    expect(blocksOf('Before\n\n![](a.png)\n\n![](b.png)\n\nAfter')).toEqual([
      { kind: 'text', text: 'Before\n\n' },
      {
        kind: 'gallery',
        images: [
          { src: 'a.png', alt: '' },
          { src: 'b.png', alt: '' }
        ]
      },
      { kind: 'text', text: '\n\nAfter' }
    ])
  })

  it('keeps trailing whitespace after a run so the prose below it keeps its spacing', () => {
    expect(blocksOf('![](a.png)\n\n![](b.png)\n\n')).toEqual([
      {
        kind: 'gallery',
        images: [
          { src: 'a.png', alt: '' },
          { src: 'b.png', alt: '' }
        ]
      },
      { kind: 'text', text: '\n\n' }
    ])
  })

  it('keeps leading whitespace before a run', () => {
    expect(blocksOf('\n\n![](a.png)')).toEqual([
      { kind: 'text', text: '\n\n' },
      { kind: 'gallery', images: [{ src: 'a.png', alt: '' }] }
    ])
  })

  it('keeps a fenced example as text, with no gallery', () => {
    const blocks = blocksOf('```md\n![](cat.png)\n```')

    expect(blocks.every((block) => block.kind === 'text')).toBe(true)
  })

  it('carries the alt text of each image into the gallery', () => {
    expect(blocksOf('![a hero](<shots/my hero.png>)\n\n![](b.png)')).toEqual([
      {
        kind: 'gallery',
        images: [
          { src: 'shots/my hero.png', alt: 'a hero' },
          { src: 'b.png', alt: '' }
        ]
      }
    ])
  })

  it('returns no block for no segments', () => {
    expect(groupMarkdownImages([])).toEqual([])
  })
})

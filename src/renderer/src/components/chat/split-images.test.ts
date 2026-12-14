import { describe, expect, it } from 'vitest'
import { splitMarkdownImages } from './split-images'

describe('splitMarkdownImages', () => {
  it('returns one text segment for a reply with no image', () => {
    expect(splitMarkdownImages('Just a sentence.')).toEqual([
      { kind: 'text', text: 'Just a sentence.' }
    ])
  })

  it('lifts an image out of the prose around it', () => {
    expect(splitMarkdownImages('Here it is:\n\n![](out/cat.png)\n\nEnjoy.')).toEqual([
      { kind: 'text', text: 'Here it is:\n\n' },
      { kind: 'image', src: 'out/cat.png', alt: '' },
      { kind: 'text', text: '\n\nEnjoy.' }
    ])
  })

  it('keeps the alt text and accepts a path with spaces in angle brackets', () => {
    expect(splitMarkdownImages('![a hero](<shots/my hero.png> "title")')).toEqual([
      { kind: 'image', src: 'shots/my hero.png', alt: 'a hero' }
    ])
  })

  it('leaves a fenced example alone, even when it looks like an image', () => {
    const text = 'Example:\n\n```md\n![](cat.png)\n```\n\nDone.'
    const segments = splitMarkdownImages(text)

    expect(segments.every((segment) => segment.kind === 'text')).toBe(true)
    const joined = segments.map((segment) => (segment.kind === 'text' ? segment.text : '')).join('')
    expect(joined).toBe(text)
  })

  it('finds an image after a code fence', () => {
    const segments = splitMarkdownImages('```\ncode\n```\n![](out/one.png)')

    expect(segments.filter((segment) => segment.kind === 'image')).toEqual([
      { kind: 'image', src: 'out/one.png', alt: '' }
    ])
  })

  it('finds several images in order', () => {
    const images = splitMarkdownImages('![](a.png) and ![](b.png)')
      .filter((segment) => segment.kind === 'image')
      .map((segment) => (segment.kind === 'image' ? segment.src : ''))

    expect(images).toEqual(['a.png', 'b.png'])
  })

  it('leaves a malformed image as text', () => {
    expect(splitMarkdownImages('![]( )')).toEqual([{ kind: 'text', text: '![]( )' }])
  })
})

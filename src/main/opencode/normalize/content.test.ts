import { describe, expect, it } from 'vitest'
import { imagesFromContent, textFromContent } from './content'

/** The content parts one tool returned, as OpenCode reports them. */
type Content = Parameters<typeof imagesFromContent>[0]

/** Paths as this platform writes them, so the same cases hold everywhere. */
const windows = process.platform === 'win32'
const root = windows ? 'C:\\work\\chat' : '/work/chat'
const inside = windows ? 'C:\\work\\chat\\out\\cat.png' : '/work/chat/out/cat.png'
const outside = windows ? 'C:\\Users\\mike\\.codex\\cat.png' : '/home/mike/.codex/cat.png'
const dotted = windows ? 'C:\\work\\chat\\..cache\\x.png' : '/work/chat/..cache/x.png'

describe('imagesFromContent', () => {
  it('keeps a data URI the renderer can show directly', () => {
    const content: Content = [
      { type: 'text', text: 'Generated cat.png' },
      { type: 'file', uri: 'data:image/png;base64,AAAA', mime: 'image/png', name: 'cat.png' }
    ]

    expect(imagesFromContent(content)).toEqual([
      { src: 'data:image/png;base64,AAAA', name: 'cat.png' }
    ])
  })

  it('makes a path inside the workspace relative, so it can be served', () => {
    const content: Content = [{ type: 'file', uri: inside, mime: 'image/png', name: 'cat.png' }]

    expect(imagesFromContent(content, root)).toEqual([
      { src: 'out/cat.png', name: 'cat.png', path: inside }
    ])
  })

  it('drops an image outside the workspace rather than serving it', () => {
    const content: Content = [{ type: 'file', uri: outside, mime: 'image/png', name: 'cat.png' }]

    expect(imagesFromContent(content, root)).toBeUndefined()
  })

  it('keeps a folder whose name merely begins with two dots', () => {
    const content: Content = [{ type: 'file', uri: dotted, mime: 'image/png' }]

    expect(imagesFromContent(content, root)).toEqual([{ src: '..cache/x.png', path: dotted }])
  })

  it('drops a remote URL, which the file protocol cannot serve', () => {
    const content: Content = [
      { type: 'file', uri: 'https://example.com/cat.png', mime: 'image/png' }
    ]

    expect(imagesFromContent(content, root)).toBeUndefined()
  })

  it('ignores non-image files and text parts', () => {
    const content: Content = [
      { type: 'file', uri: 'data:application/pdf;base64,AAAA', mime: 'application/pdf' },
      { type: 'text', text: 'done' }
    ]

    expect(imagesFromContent(content, root)).toBeUndefined()
  })

  it('keeps every image in the order the tool listed them', () => {
    const content: Content = [
      { type: 'file', uri: 'data:image/png;base64,ONE', mime: 'image/png' },
      { type: 'file', uri: 'data:image/webp;base64,TWO', mime: 'image/webp' }
    ]

    expect(imagesFromContent(content)?.map((image) => image.src)).toEqual([
      'data:image/png;base64,ONE',
      'data:image/webp;base64,TWO'
    ])
  })

  it('returns nothing for content that was never reported', () => {
    expect(imagesFromContent(undefined)).toBeUndefined()
  })
})

describe('textFromContent', () => {
  it('joins text parts and ignores file parts', () => {
    const content: Content = [
      { type: 'text', text: 'line one' },
      { type: 'file', uri: 'data:image/png;base64,AAAA', mime: 'image/png' },
      { type: 'text', text: 'line two' }
    ]

    expect(textFromContent(content)).toBe('line one\nline two')
  })
})

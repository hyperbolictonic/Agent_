import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ImageGallery } from './image-gallery'

/** The markup one gallery renders to. */
function render(images: Array<{ src: string; alt: string; path?: string }>): string {
  return renderToString(createElement(ImageGallery, { images }))
}

describe('ImageGallery', () => {
  it('flows two or more images as CSS columns', () => {
    const html = render([
      { src: 'agent-file://a.png', alt: 'first' },
      { src: 'agent-file://b.png', alt: 'second', path: 'C:/work/b.png' }
    ])

    expect(html).toContain('columns-1')
    expect(html).toContain('@[360px]:columns-2')
    expect(html).toContain('break-inside-avoid')
    expect(html).toContain('alt="first"')
    expect(html).toContain('alt="second"')
  })

  it('keeps one image at its own size with no columns', () => {
    const html = render([{ src: 'agent-file://a.png', alt: 'only' }])

    expect(html).toContain('max-h-80')
    expect(html).not.toContain('columns-1')
    expect(html).toContain('alt="only"')
  })

  it('names an untitled image with the shared fallback', () => {
    const html = render([{ src: 'agent-file://a.png', alt: '  ' }])

    expect(html).toContain('alt="Generated image"')
  })

  it('names an untitled image after its file when the path is known', () => {
    const html = render([
      { src: 'agent-file://a.png', alt: '', path: 'C:\\work\\out\\gallery-wide.svg' }
    ])

    expect(html).toContain('alt="gallery-wide.svg"')
    expect(html).toContain('View gallery-wide.svg full screen')
    expect(html).toContain('Copy file path for gallery-wide.svg')
  })

  it('names the copy control for the action it offers, not the feedback it shows', () => {
    // The copied name needs a click plus the 1.5s feedback timer, so renderToString
    // — which renders only the initial state — cannot reach that branch. This pins
    // the other side of the same ternary, so a hardcoded name fails here.
    const html = render([
      { src: 'agent-file://a.png', alt: '', path: 'C:\\work\\out\\gallery-wide.svg' }
    ])

    expect(html).toContain('aria-label="Copy file path for gallery-wide.svg"')
    expect(html).toContain('title="Copy file path for gallery-wide.svg"')
    expect(html).not.toContain('Copied path for')
  })

  it('renders nothing for an empty gallery', () => {
    expect(render([])).toBe('')
  })
})

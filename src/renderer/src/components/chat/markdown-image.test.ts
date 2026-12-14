import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

/** The workspace each render sees; a test sets it before rendering. */
const state = vi.hoisted(() => ({ target: { chatID: 'chat_1' } as { chatID: string } | null }))

vi.mock('@/hooks/use-workspace-target', () => ({ useWorkspaceTarget: () => state.target }))

const { MarkdownImage } = await import('./markdown-image')

/** The markup one image renders to. */
function render(src?: string, alt?: string): string {
  return renderToString(createElement(MarkdownImage, { src, alt }))
}

describe('MarkdownImage', () => {
  it('serves a relative path from the workspace', () => {
    state.target = { chatID: 'chat_1' }

    const html = render('shots/hero.png', 'a hero')

    expect(html).toContain('src="agent-file://chat/chat_1/shots/hero.png"')
    expect(html).toContain('alt="a hero"')
    expect(html).toContain('max-h-80')
  })

  it('renders an inline image without a workspace', () => {
    state.target = null

    const html = render('data:image/png;base64,AAAA')

    expect(html).toContain('src="data:image/png;base64,AAAA"')
  })

  it('renders nothing for a relative path when the workspace is unknown', () => {
    state.target = null

    expect(render('shots/hero.png')).toBe('')
  })

  it('renders nothing for a URL that must not be shown', () => {
    state.target = { chatID: 'chat_1' }

    expect(render('javascript:alert(1)')).toBe('')
    expect(render('file:///C:/secret.txt')).toBe('')
  })
})

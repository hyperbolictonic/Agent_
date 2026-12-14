import { describe, expect, it } from 'vitest'
import { safeUrl } from './safe-url'

describe('safeUrl', () => {
  it('keeps the schemes a reply may legitimately use', () => {
    expect(safeUrl('https://example.com/a.png')).toBe('https://example.com/a.png')
    expect(safeUrl('agent-file://chat/c1/out.png')).toBe('agent-file://chat/c1/out.png')
    expect(safeUrl('mailto:a@b.c')).toBe('mailto:a@b.c')
  })

  it('keeps an inline image', () => {
    expect(safeUrl('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA')
  })

  it('keeps a relative path for the caller to resolve', () => {
    expect(safeUrl('  out/cat.png  ')).toBe('out/cat.png')
  })

  it('drops a script or local-file URL', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('')
    expect(safeUrl('file:///C:/secret.txt')).toBe('')
    expect(safeUrl('data:text/html,<b>x</b>')).toBe('')
  })

  it('drops an empty source', () => {
    expect(safeUrl('')).toBe('')
    expect(safeUrl('   ')).toBe('')
  })
})

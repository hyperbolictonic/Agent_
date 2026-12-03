import { describe, expect, it } from 'vitest'
import { previewTail } from './preview'

describe('terminal preview', () => {
  it('keeps the last visible lines and drops trailing blanks', () => {
    expect(previewTail('one\ntwo\nthree\n\n\n', 2)).toBe('two\nthree')
  })
  it('removes colour and title escape sequences', () => {
    expect(previewTail('\u001b[31mred\u001b[0m\r\n\u001b]0;title\u0007done', 5)).toBe('red\ndone')
  })
  it('returns at least one line when asked for fewer', () => {
    expect(previewTail('only', 0)).toBe('only')
  })
})

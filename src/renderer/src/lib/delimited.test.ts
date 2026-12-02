import { describe, expect, it } from 'vitest'
import { parseDelimited } from './delimited'

describe('parseDelimited', () => {
  it('splits a header and rows', () => {
    expect(parseDelimited('name,size\nada,1\nbob,2\n', ',')).toEqual({
      header: ['name', 'size'],
      rows: [
        ['ada', '1'],
        ['bob', '2']
      ],
      truncated: false
    })
  })

  it('honours quoted delimiters, newlines and escaped quotes', () => {
    const text = 'name,note\n"Ada, A.","said ""hi""\nthen left"\n'
    expect(parseDelimited(text, ',')).toEqual({
      header: ['name', 'note'],
      rows: [['Ada, A.', 'said "hi"\nthen left']],
      truncated: false
    })
  })

  it('handles CRLF and pads short rows', () => {
    expect(parseDelimited('a,b,c\r\n1,2\r\n', ',')).toEqual({
      header: ['a', 'b', 'c'],
      rows: [['1', '2', '']],
      truncated: false
    })
  })

  it('reads tabs for TSV', () => {
    expect(parseDelimited('a\tb\n1\t2\n', '\t')).toEqual({
      header: ['a', 'b'],
      rows: [['1', '2']],
      truncated: false
    })
  })

  it('returns an empty table for blank text', () => {
    expect(parseDelimited('', ',')).toEqual({ header: [], rows: [], truncated: false })
  })
})

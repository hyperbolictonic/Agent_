import { describe, expect, it } from 'vitest'
import { extensionOf, fileKind, isMediaKind, tableDelimiter } from './file-kind'

describe('fileKind', () => {
  it('maps common extensions to a viewer kind', () => {
    expect(fileKind('assets/logo.PNG')).toBe('image')
    expect(fileKind('clip.webm')).toBe('video')
    expect(fileKind('voice.m4a')).toBe('audio')
    expect(fileKind('table.csv')).toBe('table')
    expect(fileKind('docs/README.md')).toBe('markdown')
    expect(fileKind('src/main.ts')).toBe('code')
    expect(fileKind('Makefile')).toBe('code')
  })

  it('only treats the last extension as the type', () => {
    expect(extensionOf('archive.tar.gz')).toBe('gz')
    expect(fileKind('note.md.bak')).toBe('code')
  })

  it('sends PDFs to their own viewer, whatever the case', () => {
    expect(fileKind('reports/plan.PDF')).toBe('pdf')
    expect(fileKind('draft.pdf')).toBe('pdf')
  })

  it('knows which kinds the browser renders from a URL', () => {
    expect(isMediaKind('image')).toBe(true)
    expect(isMediaKind('video')).toBe(true)
    expect(isMediaKind('audio')).toBe(true)
    expect(isMediaKind('table')).toBe(false)
    expect(isMediaKind('code')).toBe(false)
  })

  it('picks the delimiter a table uses', () => {
    expect(tableDelimiter('a.csv')).toBe(',')
    expect(tableDelimiter('a.tsv')).toBe('\t')
  })
})

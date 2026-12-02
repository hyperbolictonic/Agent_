import { describe, expect, it } from 'vitest'
import { languageForPath } from './file-language'

describe('file language', () => {
  it('maps common code extensions', () => {
    expect(languageForPath('src/main/index.ts')).toBe('typescript')
    expect(languageForPath('src/App.tsx')).toBe('tsx')
    expect(languageForPath('scripts/build.mjs')).toBe('javascript')
    expect(languageForPath('data/rows.sql')).toBe('sql')
    expect(languageForPath('crates/core/lib.rs')).toBe('rust')
  })

  it('is case insensitive and reads whole names', () => {
    expect(languageForPath('README.MD')).toBe('markdown')
    expect(languageForPath('Dockerfile')).toBe('dockerfile')
    expect(languageForPath('Makefile')).toBe('makefile')
  })

  it('returns null when no grammar matches', () => {
    expect(languageForPath('notes.txt')).toBeNull()
    expect(languageForPath('LICENSE')).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { splitCommand } from './mcp'

describe('splitCommand', () => {
  it('splits a plain command line', () => {
    expect(splitCommand('npx -y @modelcontextprotocol/server-filesystem')).toEqual([
      'npx',
      '-y',
      '@modelcontextprotocol/server-filesystem'
    ])
  })

  it('keeps a quoted argument with spaces as one token', () => {
    expect(splitCommand('tool --root "C:/My Documents/notes"')).toEqual([
      'tool',
      '--root',
      'C:/My Documents/notes'
    ])
  })

  it('honours single quotes and keeps backslashes literal inside them', () => {
    expect(splitCommand("tool 'a\\b c' now")).toEqual(['tool', 'a\\b c', 'now'])
  })

  it('unquotes an escaped quote and an escaped space', () => {
    expect(splitCommand('tool "say \\"hi\\"" two\\ words')).toEqual([
      'tool',
      'say "hi"',
      'two words'
    ])
  })

  it('collapses runs of whitespace', () => {
    expect(splitCommand('  tool \t --flag   value  ')).toEqual(['tool', '--flag', 'value'])
  })

  it('returns no arguments for empty or whitespace-only input', () => {
    expect(splitCommand('')).toEqual([])
    expect(splitCommand('   \t ')).toEqual([])
  })

  it('keeps an explicitly empty argument', () => {
    expect(splitCommand('tool ""')).toEqual(['tool', ''])
  })
})

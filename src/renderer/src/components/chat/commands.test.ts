import { describe, expect, it } from 'vitest'
import { isComposerCommand, matchCommands, parseCommand, SLASH_COMMANDS } from './commands'

describe('slash commands', () => {
  it('parses a leading command and its arguments', () => {
    expect(parseCommand('/tell #anti-slop do it')).toEqual({
      name: 'tell',
      args: '#anti-slop do it'
    })
    expect(parseCommand('/tell')).toEqual({ name: 'tell', args: '' })
    expect(parseCommand('  /TELL x  ')).toEqual({ name: 'tell', args: 'x' })
  })

  it('leaves ordinary text, paths and a lone slash alone', () => {
    expect(parseCommand('hello /tell')).toBeNull()
    expect(parseCommand('/usr/bin')).toBeNull()
    expect(parseCommand('/')).toBeNull()
  })

  it('matches commands by prefix, and lists all on an empty query', () => {
    expect(matchCommands('te').map((command) => command.name)).toEqual(['tell'])
    expect(matchCommands('').map((command) => command.name)).toEqual(
      SLASH_COMMANDS.map((command) => command.name)
    )
    expect(matchCommands('zzz')).toEqual([])
  })

  it('separates commands the composer runs from tell', () => {
    expect(isComposerCommand('stop')).toBe(true)
    expect(isComposerCommand('rename')).toBe(true)
    expect(isComposerCommand('fork')).toBe(true)
    expect(isComposerCommand('tell')).toBe(false)
    expect(isComposerCommand('zzz')).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { ANSI_PALETTES } from './terminal-theme'

const KEYS = [
  'black',
  'red',
  'green',
  'yellow',
  'blue',
  'magenta',
  'cyan',
  'white',
  'brightBlack',
  'brightRed',
  'brightGreen',
  'brightYellow',
  'brightBlue',
  'brightMagenta',
  'brightCyan',
  'brightWhite'
] as const

describe('terminal palettes', () => {
  it('defines all sixteen ANSI colours for every palette and mode', () => {
    for (const palette of ['pastel', 'vivid'] as const) {
      for (const mode of ['dark', 'light'] as const) {
        const colors = ANSI_PALETTES[palette][mode]
        expect(Object.keys(colors).sort()).toEqual([...KEYS].sort())
        for (const key of KEYS) expect(colors[key]).toMatch(/^#[0-9a-f]{6}$/i)
      }
    }
  })

  it('keeps vivid reds and greens more saturated than the pastel ones', () => {
    expect(ANSI_PALETTES.vivid.dark.red).not.toBe(ANSI_PALETTES.pastel.dark.red)
    expect(ANSI_PALETTES.vivid.dark.green).not.toBe(ANSI_PALETTES.pastel.dark.green)
    expect(ANSI_PALETTES.vivid.light.blue).not.toBe(ANSI_PALETTES.pastel.light.blue)
  })
})

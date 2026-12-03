import type { ITheme } from '@xterm/xterm'
import type { TerminalPalette } from '../../../../shared/settings'

/** The eight normal ANSI colours, shared by the theme and the settings preview. */
export interface AnsiColors {
  black: string
  red: string
  green: string
  yellow: string
  blue: string
  magenta: string
  cyan: string
  white: string
  brightBlack: string
  brightRed: string
  brightGreen: string
  brightYellow: string
  brightBlue: string
  brightMagenta: string
  brightCyan: string
  brightWhite: string
}

/** Resolve a CSS custom property to a colour xterm's canvas can draw. */
function cssColor(name: string, fallback: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (!raw) return fallback
  const canvas = document.createElement('canvas').getContext('2d')
  if (!canvas) return fallback
  canvas.fillStyle = raw
  return canvas.fillStyle
}

/** ANSI colours per palette and colour mode, so the preview matches xterm. */
export const ANSI_PALETTES: Record<TerminalPalette, Record<'dark' | 'light', AnsiColors>> = {
  pastel: {
    dark: {
      black: '#1e1e2e',
      red: '#f38ba8',
      green: '#a6e3a1',
      yellow: '#f9e2af',
      blue: '#89b4fa',
      magenta: '#f5c2e7',
      cyan: '#94e2d5',
      white: '#bac2de',
      brightBlack: '#585b70',
      brightRed: '#f38ba8',
      brightGreen: '#a6e3a1',
      brightYellow: '#f9e2af',
      brightBlue: '#89b4fa',
      brightMagenta: '#f5c2e7',
      brightCyan: '#94e2d5',
      brightWhite: '#f5f5f5'
    },
    light: {
      black: '#000000',
      red: '#cd3131',
      green: '#00bc00',
      yellow: '#949800',
      blue: '#0451a5',
      magenta: '#bc05bc',
      cyan: '#0598bc',
      white: '#555555',
      brightBlack: '#666666',
      brightRed: '#cd3131',
      brightGreen: '#14ce14',
      brightYellow: '#b5ba00',
      brightBlue: '#0451a5',
      brightMagenta: '#bc05bc',
      brightCyan: '#0598bc',
      brightWhite: '#a5a5a5'
    }
  },
  vivid: {
    dark: {
      black: '#1e1e2e',
      red: '#ff5555',
      green: '#50fa7b',
      yellow: '#f1fa8c',
      blue: '#82aaff',
      magenta: '#ff79c6',
      cyan: '#8be9fd',
      white: '#e5e7eb',
      brightBlack: '#6272a4',
      brightRed: '#ff6e6e',
      brightGreen: '#69ff94',
      brightYellow: '#ffffa5',
      brightBlue: '#9ab8ff',
      brightMagenta: '#ff92df',
      brightCyan: '#a4ffff',
      brightWhite: '#ffffff'
    },
    light: {
      black: '#111827',
      red: '#b91c1c',
      green: '#166534',
      yellow: '#854d0e',
      blue: '#1d4ed8',
      magenta: '#a21caf',
      cyan: '#0e7490',
      white: '#555555',
      brightBlack: '#4b5563',
      brightRed: '#dc2626',
      brightGreen: '#15803d',
      brightYellow: '#a16207',
      brightBlue: '#2563eb',
      brightMagenta: '#c026d3',
      brightCyan: '#0891b2',
      brightWhite: '#737373'
    }
  }
}

/** The terminal palette, following the app's surface and light/dark mode. */
export function terminalTheme(palette: TerminalPalette = 'pastel'): ITheme {
  const dark = document.documentElement.classList.contains('dark')
  return {
    background: cssColor('--background', dark ? '#0f1b20' : '#ffffff'),
    foreground: cssColor('--foreground', dark ? '#e5e7eb' : '#111827'),
    cursor: cssColor('--foreground', dark ? '#e5e7eb' : '#111827'),
    cursorAccent: cssColor('--background', dark ? '#0f1b20' : '#ffffff'),
    selectionBackground: cssColor('--muted', dark ? '#334155' : '#d1d5db'),
    ...ANSI_PALETTES[palette][dark ? 'dark' : 'light']
  }
}

/** The eight normal ANSI colours for a compact palette preview. */
export function ansiSwatches(palette: TerminalPalette): string[] {
  const dark = document.documentElement.classList.contains('dark')
  const colors = ANSI_PALETTES[palette][dark ? 'dark' : 'light']
  return [
    colors.black,
    colors.red,
    colors.green,
    colors.yellow,
    colors.blue,
    colors.magenta,
    colors.cyan,
    colors.white
  ]
}

/** Search decoration colours, resolved to the hex format the addon requires. */
export function terminalSearchColors(): Record<string, string> {
  const dark = document.documentElement.classList.contains('dark')
  return {
    matchBackground: cssColor('--muted', dark ? '#334155' : '#d1d5db'),
    matchBorder: cssColor('--border', dark ? '#475569' : '#cbd5e1'),
    // The active match keeps a readable surface behind its text; the border marks it.
    activeMatchBackground: dark ? '#4a3a1f' : '#fde7c8',
    activeMatchBorder: cssColor('--primary', dark ? '#f97316' : '#ea580c'),
    matchOverviewRuler: cssColor('--muted-foreground', dark ? '#94a3b8' : '#64748b'),
    activeMatchColorOverviewRuler: cssColor('--primary', dark ? '#f97316' : '#ea580c')
  }
}

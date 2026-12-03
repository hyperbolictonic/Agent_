import type { ITheme } from '@xterm/xterm'

/** Resolve a CSS custom property to a color xterm's canvas can draw. */
function cssColor(name: string, fallback: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (!raw) return fallback
  const canvas = document.createElement('canvas').getContext('2d')
  if (!canvas) return fallback
  canvas.fillStyle = raw
  return canvas.fillStyle
}

/** The terminal palette, following the app's surface and light/dark mode. */
export function terminalTheme(): ITheme {
  const dark = document.documentElement.classList.contains('dark')
  return {
    background: cssColor('--background', dark ? '#0f1b20' : '#ffffff'),
    foreground: cssColor('--foreground', dark ? '#e5e7eb' : '#111827'),
    cursor: cssColor('--foreground', dark ? '#e5e7eb' : '#111827'),
    cursorAccent: cssColor('--background', dark ? '#0f1b20' : '#ffffff'),
    selectionBackground: cssColor('--muted', dark ? '#334155' : '#d1d5db'),
    black: dark ? '#1e1e2e' : '#000000',
    red: dark ? '#f38ba8' : '#cd3131',
    green: dark ? '#a6e3a1' : '#00bc00',
    yellow: dark ? '#f9e2af' : '#949800',
    blue: dark ? '#89b4fa' : '#0451a5',
    magenta: dark ? '#f5c2e7' : '#bc05bc',
    cyan: dark ? '#94e2d5' : '#0598bc',
    white: dark ? '#bac2de' : '#555555',
    brightBlack: dark ? '#585b70' : '#666666',
    brightRed: dark ? '#f38ba8' : '#cd3131',
    brightGreen: dark ? '#a6e3a1' : '#14ce14',
    brightYellow: dark ? '#f9e2af' : '#b5ba00',
    brightBlue: dark ? '#89b4fa' : '#0451a5',
    brightMagenta: dark ? '#f5c2e7' : '#bc05bc',
    brightCyan: dark ? '#94e2d5' : '#0598bc',
    brightWhite: dark ? '#f5f5f5' : '#a5a5a5'
  }
}

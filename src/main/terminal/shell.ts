import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'

/** Enough scrollback for a reattached pane without holding a session forever. */
const MAX_BUFFER = 200_000

/** Round and clamp a terminal dimension to the PTY's safe range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

/** PowerShell prompt that keeps the last two folders and trims long paths. */
function shortPrompt(): string {
  return [
    'function global:prompt {',
    '$p = $PWD.Path;',
    "$h = [Environment]::GetFolderPath('UserProfile');",
    '$l = Split-Path -Leaf $PWD;',
    'if (-not $l) { $l = $p };',
    "if ($l.Length -gt 24) { $l = $l.Substring(0, 10) + '...' + $l.Substring($l.Length - 10) };",
    '$par = Split-Path -Leaf (Split-Path -Parent $PWD);',
    "if ($p -eq $h) { $label = '~' } elseif ($par) { $label = $par + '\\' + $l } else { $label = $l };",
    "if ($label.Length -gt 28) { $label = '...\\' + $l };",
    "'PS ' + $label + '> '",
    '}'
  ].join(' ')
}

/** PowerShell when it is installed, then the platform shell. */
export function defaultShell(): { file: string; args: string[] } {
  if (process.platform === 'win32') {
    const pwsh = join(
      process.env.ProgramFiles ?? 'C:\\Program Files',
      'PowerShell',
      '7',
      'pwsh.exe'
    )
    const prompt = ['-NoLogo', '-NoExit', '-Command', shortPrompt()]
    if (existsSync(pwsh)) return { file: pwsh, args: prompt }
    const powershell = join(
      process.env.SystemRoot ?? 'C:\\Windows',
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe'
    )
    if (existsSync(powershell)) return { file: powershell, args: prompt }
    return { file: process.env.ComSpec ?? 'cmd.exe', args: [] }
  }
  return { file: process.env.SHELL ?? '/bin/bash', args: [] }
}

/** A short, readable tab name for the shell that was started. */
export function shellTitle(file: string): string {
  const name = basename(file).replace(/\.exe$/i, '')
  if (/^pwsh$/i.test(name)) return 'PowerShell'
  if (/^powershell$/i.test(name)) return 'Windows PowerShell'
  if (/^cmd$/i.test(name)) return 'Command Prompt'
  if (/^bash$/i.test(name)) return 'Bash'
  if (/^zsh$/i.test(name)) return 'Zsh'
  if (/^fish$/i.test(name)) return 'Fish'
  return name || 'Terminal'
}

/** The shell's name, numbered when that name is already on the strip. */
export function nextTitle(titles: string[], shellFile: string): string {
  const base = shellTitle(shellFile)
  const used = new Set(titles)
  if (!used.has(base)) return base
  let count = 2
  while (used.has(`${base} ${count}`)) count += 1
  return `${base} ${count}`
}

/** The environment a shell should see, without Electron's own switches. */
export function shellEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue
    if (key === 'ELECTRON_RUN_AS_NODE' || key === 'ELECTRON_NO_ATTACH_CONSOLE') continue
    env[key] = value
  }
  env.TERM = 'xterm-256color'
  env.COLORTERM = 'truecolor'
  env.TERM_PROGRAM = 'Agent_'
  return env
}

/** Keep the tail of a session's output, cut at a line boundary where possible. */
export function appendBuffer(buffer: string, data: string): string {
  const next = buffer + data
  if (next.length <= MAX_BUFFER) return next
  const start = next.length - MAX_BUFFER
  const newline = next.indexOf('\n', start)
  return newline >= 0 ? next.slice(newline + 1) : next.slice(start)
}

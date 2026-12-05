import { spawnSync } from 'node:child_process'
import { extname } from 'node:path'
import type { ToolManifest } from '../../shared/tool-types'
import { shellEnv } from '../terminal/shell'

/** The command, arguments and environment needed to execute one entry file. */
export interface ScriptInvocation {
  command: string
  args: string[]
  env: NodeJS.ProcessEnv
}

/** Probe whether an executable resolves; injectable so tests never spawn. */
export type CommandProbe = (command: string) => boolean

/** Entry extensions executed by Electron's bundled Node. */
const NODE_EXTENSIONS = new Set(['.mjs', '.js', '.cjs'])

/** Ask pwsh for its major version; a resolved pwsh exits 0. */
function defaultHasCommand(command: string): boolean {
  const probe = spawnSync(command, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], {
    stdio: 'ignore',
    windowsHide: true
  })
  return probe.status === 0
}

/**
 * Build a spawn invocation for a tool entry.
 *
 * The environment starts from the terminal's cleaned `shellEnv()`: Electron's
 * own switches (`ELECTRON_RUN_AS_NODE`, `ELECTRON_NO_ATTACH_CONSOLE`) and other
 * internals are already removed there, so a tool sees the same variables a
 * terminal command would. Node entries then set `ELECTRON_RUN_AS_NODE=1` so the
 * Electron binary behaves as plain Node without a system Node install.
 *
 * The extension selects the runtime; `manifest.runtime` is only consulted when
 * the extension is unrecognised, which the manifest validator already refuses.
 */
export function scriptInvocation(
  manifest: Pick<ToolManifest, 'runtime'>,
  entryPath: string,
  platform: NodeJS.Platform = process.platform,
  hasCommand: CommandProbe = defaultHasCommand
): ScriptInvocation {
  const env = shellEnv()
  const extension = extname(entryPath).toLowerCase()
  if (NODE_EXTENSIONS.has(extension)) {
    return {
      command: process.execPath,
      args: [entryPath],
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' }
    }
  }
  if (extension === '.ps1') {
    const command = hasCommand('pwsh') ? 'pwsh' : 'powershell.exe'
    return {
      command,
      args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', entryPath],
      env
    }
  }
  if (extension === '.sh') {
    return { command: process.env.SHELL || '/bin/sh', args: [entryPath], env }
  }
  if (extension === '.cmd' || extension === '.bat') {
    return {
      command: process.env.COMSPEC || 'cmd.exe',
      args: ['/d', '/s', '/c', entryPath],
      env
    }
  }
  throw new Error(
    `Cannot run the ${manifest.runtime} tool entry "${entryPath}" on ${platform}: unsupported extension.`
  )
}

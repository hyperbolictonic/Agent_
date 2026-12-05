import { describe, expect, it } from 'vitest'
import type { ToolManifest } from '../../shared/tool-types'
import { scriptInvocation } from './exec'

/** Just the runtime is read from the manifest by the invocation builder. */
const nodeManifest: Pick<ToolManifest, 'runtime'> = { runtime: 'node' }
const shellManifest: Pick<ToolManifest, 'runtime'> = { runtime: 'shell' }

describe('scriptInvocation', () => {
  it('runs a Node entry through Electron with ELECTRON_RUN_AS_NODE', () => {
    const invocation = scriptInvocation(nodeManifest, '/tools/x/run.mjs', 'linux', () => false)
    expect(invocation.command).toBe(process.execPath)
    expect(invocation.args).toEqual(['/tools/x/run.mjs'])
    expect(invocation.env.ELECTRON_RUN_AS_NODE).toBe('1')
    expect(invocation.env.TERM).toBe('xterm-256color')
  })

  it('prefers pwsh for a .ps1 when the probe resolves it', () => {
    const probed: string[] = []
    const invocation = scriptInvocation(shellManifest, '/tools/x/run.ps1', 'win32', (command) => {
      probed.push(command)
      return true
    })
    expect(probed).toEqual(['pwsh'])
    expect(invocation.command).toBe('pwsh')
    expect(invocation.args).toEqual([
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      '/tools/x/run.ps1'
    ])
    expect(invocation.env.ELECTRON_RUN_AS_NODE).toBeUndefined()
  })

  it('falls back to Windows PowerShell when pwsh does not resolve', () => {
    const invocation = scriptInvocation(shellManifest, '/tools/x/run.ps1', 'win32', () => false)
    expect(invocation.command).toBe('powershell.exe')
  })

  it('runs a .sh through SHELL, falling back to /bin/sh', () => {
    const saved = process.env.SHELL
    try {
      delete process.env.SHELL
      expect(scriptInvocation(shellManifest, '/tools/x/run.sh', 'linux').command).toBe('/bin/sh')
      process.env.SHELL = '/bin/zsh'
      const invocation = scriptInvocation(shellManifest, '/tools/x/run.sh', 'linux')
      expect(invocation.command).toBe('/bin/zsh')
      expect(invocation.args).toEqual(['/tools/x/run.sh'])
    } finally {
      if (saved === undefined) delete process.env.SHELL
      else process.env.SHELL = saved
    }
  })

  it('runs .cmd and .bat through COMSPEC, falling back to cmd.exe', () => {
    const saved = process.env.COMSPEC
    try {
      delete process.env.COMSPEC
      expect(scriptInvocation(shellManifest, 'C:\\tools\\run.cmd', 'win32').command).toBe('cmd.exe')
      process.env.COMSPEC = 'C:\\Windows\\System32\\cmd.exe'
      const invocation = scriptInvocation(shellManifest, 'C:\\tools\\run.bat', 'win32')
      expect(invocation.command).toBe('C:\\Windows\\System32\\cmd.exe')
      expect(invocation.args).toEqual(['/d', '/s', '/c', 'C:\\tools\\run.bat'])
    } finally {
      if (saved === undefined) delete process.env.COMSPEC
      else process.env.COMSPEC = saved
    }
  })

  it('lets the extension select the runtime, not the declared one', () => {
    const asShell = scriptInvocation(nodeManifest, '/tools/x/run.ps1', 'win32', () => false)
    expect(asShell.command).toBe('powershell.exe')
    const asNode = scriptInvocation(shellManifest, '/tools/x/run.mjs', 'linux', () => false)
    expect(asNode.command).toBe(process.execPath)
  })

  it('refuses an unsupported extension', () => {
    expect(() => scriptInvocation(nodeManifest, '/tools/x/run.py', 'linux', () => false)).toThrow(
      /unsupported extension/
    )
  })
})

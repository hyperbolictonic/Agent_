import type { WebContents } from 'electron'
import * as pty from '@lydell/node-pty'
import type {
  TerminalDataEvent,
  TerminalExitEvent,
  TerminalOpened,
  TerminalTabInfo,
  TerminalTarget
} from '../../shared/terminal'
import { appendBuffer, clamp, shellEnv } from './shell'

interface SessionInput {
  id: string
  scope: string
  target: TerminalTarget
  title: string
  cwd: string
  shell: { file: string; args: string[] }
  cols: number
  rows: number
  sender: WebContents | null
  attachID: string
  /** Called at most every few hundred ms while the shell produces output. */
  onOutput?: (id: string) => void
}

/**
 * One shell: its PTY, scrollback, and the screen currently receiving output.
 * The pane may come and go; this object keeps the process alive between visits.
 */
export class TerminalSession {
  readonly id: string
  readonly scope: string
  readonly target: TerminalTarget
  readonly cwd: string
  readonly shell: string
  title: string
  sender: WebContents | null
  attachID: string
  cols: number
  rows: number
  private readonly term: pty.IPty
  private readonly disposed: pty.IDisposable[] = []
  private readonly onOutput: ((id: string) => void) | undefined
  private buffer = ''
  private seq = 0
  private lastActivity = 0
  private exited = false
  private exitCode: number | null = null

  constructor(input: SessionInput) {
    this.id = input.id
    this.scope = input.scope
    this.target = input.target
    this.title = input.title
    this.cwd = input.cwd
    this.shell = input.shell.file
    this.sender = input.sender
    this.attachID = input.attachID
    this.cols = clamp(input.cols, 2, 500)
    this.rows = clamp(input.rows, 2, 300)
    this.onOutput = input.onOutput
    this.term = pty.spawn(input.shell.file, input.shell.args, {
      name: 'xterm-256color',
      cols: this.cols,
      rows: this.rows,
      cwd: input.cwd,
      env: shellEnv()
    })
    this.disposed.push(
      this.term.onData((data) => {
        this.buffer = appendBuffer(this.buffer, data)
        this.seq += 1
        this.emitData({ id: this.id, data, seq: this.seq })
        const now = Date.now()
        if (this.onOutput && now - this.lastActivity > 400) {
          this.lastActivity = now
          this.onOutput(this.id)
        }
      })
    )
    this.disposed.push(
      this.term.onExit(({ exitCode }) => {
        this.exited = true
        this.exitCode = exitCode
        const note = `\r\n\u001b[90m[process exited with code ${exitCode}]\u001b[0m\r\n`
        this.buffer = appendBuffer(this.buffer, note)
        this.seq += 1
        this.emitData({ id: this.id, data: note, seq: this.seq })
        this.emitExit({ id: this.id, exitCode })
      })
    )
  }

  /** Show this shell on one screen, sizing it to fit. */
  attach(sender: WebContents, cols: number, rows: number, attachID: string): TerminalOpened {
    this.sender = sender
    this.attachID = attachID
    if (!this.exited) this.resize(cols, rows)
    return this.snapshot()
  }

  /** Stop streaming to a screen that is going away; keep the process alive. */
  detach(sender: WebContents, attachID: string): void {
    if (this.sender === sender && this.attachID === attachID) this.sender = null
  }

  input(data: string): void {
    if (!this.exited) this.term.write(data)
  }

  resize(cols: number, rows: number): void {
    this.cols = clamp(cols, 2, 500)
    this.rows = clamp(rows, 2, 300)
    if (!this.exited) this.term.resize(this.cols, this.rows)
  }

  stop(): void {
    for (const disposable of this.disposed) disposable.dispose()
    this.disposed.length = 0
    try {
      this.term.kill()
    } catch {
      // The shell may already be gone.
    }
  }

  info(): TerminalTabInfo {
    return {
      id: this.id,
      title: this.title,
      cwd: this.cwd,
      exited: this.exited,
      exitCode: this.exitCode
    }
  }

  snapshot(): TerminalOpened {
    return {
      ...this.info(),
      shell: this.shell,
      buffer: this.buffer,
      seq: this.seq
    }
  }

  private emitData(payload: TerminalDataEvent): void {
    if (this.sender && !this.sender.isDestroyed()) this.sender.send('terminal:data', payload)
  }

  private emitExit(payload: TerminalExitEvent): void {
    if (this.sender && !this.sender.isDestroyed()) this.sender.send('terminal:exit', payload)
  }
}

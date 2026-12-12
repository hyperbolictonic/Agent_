import { spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import type { McpAuthAttempt, McpAuthStatus } from '../../../shared/mcp'

/** The attempt a status, complete or cancel call names. */
interface AttemptRef {
  integrationID: string
  attemptID: string
}

/** How long a run waits for the user before it is given up on. */
const RUN_TTL_MS = 10 * 60 * 1000
/** How long a run gets to print its sign-in page before we stop waiting. */
const URL_WAIT_MS = 800
/** Enough output to explain a failure, without holding a whole transcript. */
const OUTPUT_LIMIT = 4000
/** A name the shell may receive. Rejected otherwise, since Windows runs the CLI through one. */
const SIGN_IN_NAME = /^[A-Za-z0-9._-]{1,64}$/

/** One `opencode mcp auth` process and what it has said so far. */
interface Run {
  server: string
  child: ChildProcess
  output: string
  startedAt: number
  state: 'pending' | 'complete' | 'failed'
  message?: string
  url?: string
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Drop terminal colour so a captured line can be shown in the UI. */
function plain(text: string): string {
  // The ESC byte is the whole point: it is what an ANSI colour sequence starts with.
  // eslint-disable-next-line no-control-regex
  return text.replace(/\u001b\[[0-9;]*m/g, '')
}

/** The lines of output that carry meaning, newest last. */
function meaningful(output: string): string[] {
  return plain(output)
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s│┌└├─■✓✗⚠]+/u, '').trim())
    .filter((line) => line.length > 0)
}

/** The last few meaningful lines, which is how the CLI reports a failure. */
function summary(output: string): string {
  return meaningful(output).slice(-3).join(' ')
}

/** A held callback port is an instruction, not a raw CLI line. */
function explain(message: string): string {
  if (!/port \d+ .*in use/i.test(message)) return message
  // Restarting does not help: the service re-binds the port seconds later, and
  // its own sign-in endpoint fails against that same listener.
  return 'OpenCode is holding the sign-in callback port, and its own sign-in endpoint fails the same way, so this cannot finish. Please report it.'
}

/** The first http(s) address the CLI asks the user to open. */
function signInUrl(output: string): string | undefined {
  const match = plain(output).match(/https?:\/\/[^\s"'<>]+/)
  return match?.[0].replace(/[.,;)]+$/, '')
}

/** How long the run may report itself as pending, from its start. */
function isStale(run: Run, now: number): boolean {
  return run.state === 'pending' && now - run.startedAt > RUN_TTL_MS
}

/**
 * Run an MCP server's OAuth sign-in as `opencode mcp auth <server>`.
 *
 * OpenCode's attempt API cannot drive Google: it expects dynamic client
 * registration, which Google's authorization server does not offer. The CLI
 * reads the static client from the workspace config instead, so the process is
 * the attempt. It inherits the credential environment, takes the workspace as
 * its directory, and is killed to cancel.
 */
export class OpenCodeAuth {
  private readonly runs = new Map<string, Run>()
  private readonly urlWaitMs: number

  /**
   * @param serviceEnv Credential environment the CLI must inherit.
   * @param urlWaitMs How long to wait for a printed sign-in page; tests pass 0.
   */
  constructor(
    private readonly serviceEnv?: () => Promise<Record<string, string>>,
    urlWaitMs: number = URL_WAIT_MS
  ) {
    this.urlWaitMs = urlWaitMs
  }

  /** Start a sign-in and describe it, once enough is known to describe it. */
  async start(directory: string, server: string): Promise<McpAuthAttempt> {
    this.prune()
    if (!SIGN_IN_NAME.test(server)) {
      throw new Error(`"${server}" is not a name the sign-in command can take.`)
    }
    const id = randomUUID()
    const env = { ...process.env, ...(await this.serviceEnv?.()) }
    const child = spawn('opencode', ['mcp', 'auth', server], {
      cwd: directory,
      env,
      windowsHide: true,
      // Windows installs the CLI as a .cmd shim, which Node refuses to spawn directly.
      shell: process.platform === 'win32',
      stdio: ['pipe', 'pipe', 'pipe']
    })
    const run: Run = { server, child, output: '', startedAt: Date.now(), state: 'pending' }
    this.runs.set(id, run)
    const collect = (chunk: Buffer | string): void => {
      run.output = (run.output + String(chunk)).slice(-OUTPUT_LIMIT)
      run.url ??= signInUrl(run.output)
    }
    child.stdout?.on('data', collect)
    child.stderr?.on('data', collect)
    child.once('error', (cause) => {
      run.state = 'failed'
      run.message = messageOf(cause)
    })
    child.once('close', (code) => {
      if (run.state !== 'pending') return
      run.state = code === 0 ? 'complete' : 'failed'
      if (run.state === 'failed') {
        run.message = explain(summary(run.output) || `Sign-in exited with code ${code}.`)
      }
    })
    await this.settleBriefly(run)
    return {
      server,
      // The run is the attempt, so its own identifiers name it.
      integrationID: 'opencode-mcp-cli',
      attemptID: id,
      url: run.url ?? '',
      instructions: 'Finish signing in with Google in the browser window OpenCode opened.',
      mode: 'auto',
      expires: run.startedAt + RUN_TTL_MS
    }
  }

  /** Where a run stands; only a failure or an expiry carries a reason. */
  async status(_directory: string, attempt: AttemptRef): Promise<McpAuthStatus> {
    const run = this.runs.get(attempt.attemptID)
    if (!run) return { status: 'expired', message: 'That sign-in is no longer running.' }
    if (isStale(run, Date.now())) {
      await this.stop(run)
      return { status: 'expired', message: 'The sign-in timed out before it finished.' }
    }
    if (run.state === 'complete') return { status: 'complete' }
    if (run.state === 'failed') return { status: 'failed', message: run.message }
    return { status: 'pending' }
  }

  /** The CLI reads the code itself, so there is nothing for the app to submit. */
  async complete(): Promise<void> {
    throw new Error('The sign-in process reads the authorization code itself.')
  }

  /** Abandon a run; the browser may still be open, but nothing will complete. */
  async cancel(_directory: string, attempt: AttemptRef): Promise<void> {
    const run = this.runs.get(attempt.attemptID)
    if (!run) return
    if (run.state === 'pending') await this.stop(run)
    this.runs.delete(attempt.attemptID)
  }

  /** Wait briefly for a URL or an exit, so the page can show either at once. */
  private async settleBriefly(run: Run): Promise<void> {
    const deadline = Date.now() + this.urlWaitMs
    while (Date.now() < deadline) {
      if (run.url !== undefined || run.state !== 'pending') return
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }

  /** A process this app started is a process this app may end. */
  private async stop(run: Run): Promise<void> {
    const { child } = run
    if (child.exitCode !== null) return
    // On Windows the CLI runs under a shim, so the whole tree has to go.
    if (process.platform === 'win32' && child.pid !== undefined) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }).once(
        'error',
        () => child.kill()
      )
      return
    }
    child.kill('SIGTERM')
  }

  /** Forget settled runs old enough that nothing will ask about them again. */
  private prune(): void {
    const now = Date.now()
    for (const [id, run] of this.runs) {
      if (run.state !== 'pending' && now - run.startedAt > RUN_TTL_MS) this.runs.delete(id)
    }
  }
}

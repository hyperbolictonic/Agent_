import { spawn } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Readable } from 'node:stream'
import type { RunToolInput, ToolRunResult } from '../../shared/tool-types'
import { scriptInvocation } from './exec'
import { toolPaths } from './manifest'
import type { ToolStore } from './store'

/** Runs get a minute by default; callers may ask for 1 second to 5 minutes. */
const DEFAULT_TIMEOUT_MS = 60_000
const MIN_TIMEOUT_MS = 1_000
const MAX_TIMEOUT_MS = 300_000

/** Captured bytes per stream; beyond this the result is marked truncated. */
const CAPTURE_BYTES = 256 * 1024

/** One stream's captured chunks and how much of the cap they use. */
interface Capture {
  chunks: Buffer[]
  size: number
  truncated: boolean
}

/** Clamp a requested timeout into the runner's fixed safe range. */
function clampTimeout(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return DEFAULT_TIMEOUT_MS
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.round(value)))
}

/** Keep the first bytes of a stream up to the cap and note when it overflowed. */
function collect(stream: Readable, capture: Capture): void {
  stream.on('data', (chunk: Buffer | string) => {
    if (capture.truncated) return
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    const remaining = CAPTURE_BYTES - capture.size
    if (bytes.length > remaining) {
      capture.chunks.push(bytes.subarray(0, remaining))
      capture.size = CAPTURE_BYTES
      capture.truncated = true
      return
    }
    capture.chunks.push(bytes)
    capture.size += bytes.length
  })
}

/** The captured text with the truncation marker appended exactly once. */
function capturedText(capture: Capture): string {
  const text = Buffer.concat(capture.chunks).toString('utf8')
  return capture.truncated ? `${text}\n…[truncated]` : text
}

/** Validate an explicit working directory; the tool folder is the default. */
async function resolveCwd(cwd: string | undefined, fallback: string): Promise<string> {
  if (!cwd) return fallback
  const target = resolve(cwd)
  const info = await stat(target).catch(() => null)
  if (!info?.isDirectory()) throw new Error(`Working directory "${cwd}" does not exist.`)
  return target
}

/**
 * Execute a stored tool with JSON on stdin and bounded output on stdout/stderr.
 * A failing or hanging script is a result, never an exception; only a missing
 * or archived tool throws.
 */
export class ToolRunner {
  constructor(private readonly store: ToolStore) {}

  async run(request: RunToolInput): Promise<ToolRunResult> {
    const manifest = await this.store.assertRunnable(request.id)
    const paths = toolPaths(this.store.root, manifest.id)
    const cwd = await resolveCwd(request.cwd, paths.dir)
    const invocation = scriptInvocation(manifest, paths.entry(manifest.entry))
    const timeoutMs = clampTimeout(request.timeoutMs)
    const startedAt = Date.now()

    return await new Promise<ToolRunResult>((settle) => {
      const stdout: Capture = { chunks: [], size: 0, truncated: false }
      const stderr: Capture = { chunks: [], size: 0, truncated: false }
      const notes: string[] = []
      let timedOut = false
      let settled = false

      const child = spawn(invocation.command, invocation.args, {
        cwd,
        env: invocation.env,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true
      })
      if (child.stdout) collect(child.stdout, stdout)
      if (child.stderr) collect(child.stderr, stderr)

      const timer = setTimeout(() => {
        timedOut = true
        child.kill()
      }, timeoutMs)

      const finish = (exitCode: number | null): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        const capturedErr = capturedText(stderr)
        settle({
          toolID: manifest.id,
          version: manifest.version,
          hash: manifest.hash,
          ok: exitCode === 0 && !timedOut,
          exitCode,
          timedOut,
          durationMs: Date.now() - startedAt,
          stdout: capturedText(stdout),
          stderr: [capturedErr, ...notes].filter(Boolean).join('\n'),
          truncated: stdout.truncated || stderr.truncated,
          startedAt
        })
      }

      child.on('error', (error) => {
        notes.push(error.message)
        finish(null)
      })
      child.on('close', (code) => finish(code))
      child.stdin?.on('error', () => {})
      child.stdin?.write(JSON.stringify(request.input ?? {}))
      child.stdin?.end()
    })
  }
}

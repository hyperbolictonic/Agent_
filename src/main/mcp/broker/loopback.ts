import { createServer, type Server } from 'node:http'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'

/** Where the provider sends the browser back to; the route Google expects. */
const CALLBACK_PATH = '/mcp/oauth/callback'

/** A sign-in page that tells the user what to do with the window. */
const DONE_PAGE = `<!doctype html><meta charset="utf-8"><title>Signed in</title>
<body style="font:16px system-ui;padding:3rem;max-width:34rem">
<h1 style="font-size:1.25rem">Signed in</h1>
<p>You can close this window and return to Agent_.</p>`

/** A loopback listener waiting for one authorization code. */
export interface Loopback {
  port: number
  redirectUri: string
  /** Resolves with the code, rejects on a provider error, a bad state, or a timeout. */
  code: Promise<string>
  close(): Promise<void>
}

/** How long a browser consent may take before the listener gives up. */
const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000

/**
 * When to use: receive the authorization code from a consent page. The listener
 * binds an ephemeral loopback port, which is what keeps it clear of the port the
 * OpenCode service already holds — the collision that made the CLI unusable.
 */
export async function openLoopback(state: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Loopback> {
  let settle: { resolve: (code: string) => void; reject: (error: Error) => void } | null = null
  const code = new Promise<string>((resolve, reject) => {
    settle = { resolve, reject }
  })
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (url.pathname !== CALLBACK_PATH) {
      res.writeHead(404).end()
      return
    }
    const error = url.searchParams.get('error')
    const returned = url.searchParams.get('state')
    const value = url.searchParams.get('code')
    if (error) {
      res.writeHead(400, { 'content-type': 'text/html' }).end(DONE_PAGE)
      settle?.reject(new Error(`Sign-in was refused: ${error}`))
      return
    }
    if (returned !== state) {
      // A mismatched state is a possible injection, so the answer is never used.
      res.writeHead(400, { 'content-type': 'text/html' }).end(DONE_PAGE)
      settle?.reject(new Error('Sign-in returned a different state than it was started with'))
      return
    }
    if (!value) {
      res.writeHead(400, { 'content-type': 'text/html' }).end(DONE_PAGE)
      settle?.reject(new Error('Sign-in returned no authorization code'))
      return
    }
    res.writeHead(200, { 'content-type': 'text/html' }).end(DONE_PAGE)
    settle?.resolve(value)
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve())
  })
  const port = (server.address() as AddressInfo).port

  const timer = setTimeout(() => {
    settle?.reject(new Error('Sign-in timed out before the browser finished'))
  }, timeoutMs)
  // The timer must not keep the process alive on its own.
  timer.unref?.()

  const close = async (): Promise<void> => {
    clearTimeout(timer)
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
  // One answer is enough; the listener never serves a second authorize.
  void code.finally(() => void close()).catch(() => undefined)

  return { port, redirectUri: `http://127.0.0.1:${port}${CALLBACK_PATH}`, code, close }
}

/** A fresh state value, compared when the browser returns. */
export function createState(): string {
  return randomBytes(16).toString('base64url')
}

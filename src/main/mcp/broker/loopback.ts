import { createServer, type Server } from 'node:http'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'

/** Google documents a loopback redirect with no path; the port is what matters. */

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

/** Where the listener binds, and which host it advertises in the redirect. */
export interface LoopbackOptions {
  timeoutMs?: number
  /** Fixed port for a client that matches the redirect exactly; 0 picks one. */
  port?: number
  /** Advertised host. A Web client matches it exactly, including the port. */
  host?: string
}

/**
 * When to use: receive the authorization code from a consent page. The listener
 * binds a loopback port, ephemeral by default, which is what keeps it clear of
 * the port the OpenCode service already holds — the collision that made the CLI
 * unusable. A provider that requires an exact registered redirect passes a fixed
 * port and host instead.
 */
export async function openLoopback(
  state: string,
  options: LoopbackOptions = {}
): Promise<Loopback> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const bindPort = options.port ?? 0
  const host = options.host ?? '127.0.0.1'
  let settle: { resolve: (code: string) => void; reject: (error: Error) => void } | null = null
  const code = new Promise<string>((resolve, reject) => {
    settle = { resolve, reject }
  })
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    // Any path is answered: the redirect is registered without one, and a
    // browser may still append a slash.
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
    // Bind on the loopback interface whatever host is advertised: a registered
    // `http://localhost:<port>` still resolves here, and binding wider would
    // expose the code listener to the network for no reason.
    server.listen(bindPort, '127.0.0.1', () => resolve())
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

  return { port, redirectUri: `http://${host}:${port}`, code, close }
}

/** A fresh state value, compared when the browser returns. */
export function createState(): string {
  return randomBytes(16).toString('base64url')
}

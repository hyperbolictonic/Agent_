import type { McpAuthAttempt } from '../../../../shared/mcp'
import { cancelAttempt, type McpAuthTarget } from './mcp-sign-in'

/**
 * How long a start may block before the row gives up. OpenCode's CLI can sit on
 * its own listener, and an unresolved start leaves every Sign in button disabled
 * with nothing to explain it, because no row was ever entered.
 */
const START_TIMEOUT_MS = 30_000

/** Race a call against a timeout; the timer never keeps the renderer alive. */
function withTimeout<T>(work: Promise<T>, ms = START_TIMEOUT_MS): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      const timer: unknown = setTimeout(
        () => reject(new Error('Sign-in did not start in time. Try again.')),
        ms
      )
      ;(timer as { unref?: () => void }).unref?.()
    })
  ])
}

/**
 * When to use: begin one sign-in attempt, bounded. A start that arrives after the
 * timeout is cancelled on main rather than left open, since no row waits for it.
 */
export async function startAttempt(target: McpAuthTarget, server: string): Promise<McpAuthAttempt> {
  const started = window.api.startMcpAuth({ ...target, server })
  try {
    return await withTimeout(started)
  } catch (error) {
    started.then((late) => void cancelAttempt(target, late)).catch(() => undefined)
    throw error
  }
}

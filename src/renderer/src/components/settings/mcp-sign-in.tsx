import { useEffect, useRef } from 'react'
import { label } from '../../../../shared/labels'
import type { McpAuthAttempt, McpAuthStatus } from '../../../../shared/mcp'
import type { PresetOutcome } from './mcp-presets-data'

/** How often an open attempt asks whether the browser finished, in ms. */
const POLL_MS = 2000

/** The bot or chat whose MCP config an attempt belongs to. */
export type McpAuthTarget = { botID: string } | { chatID: string }

/** What one row shows while its attempt is open, or after it failed. */
export type RowSignIn =
  { kind: 'waiting'; attempt: McpAuthAttempt } | { kind: 'failed'; message: string }

/** How many of the preset servers are signed in so far. */
export interface AllProgress {
  done: number
  total: number
}

/** What the sign-in controls of one row need. */
export interface RowSignInProps {
  /** The displayed server name, for the accessible label and announcements. */
  name: string
  state: RowSignIn | undefined
  /** Another attempt is open, so this row waits its turn. */
  busy: boolean
  onStart: (opener: HTMLElement | null) => void
  onCancel: () => void
}

/** The state of the paste-code dialog, rendered once per page. */
export interface SignInDialog {
  open: boolean
  attempt: McpAuthAttempt | null
  saving: boolean
  error: string | null
  onClose: () => void
  onSubmit: (code: string) => void
}

/** What the MCP settings page gets from the sign-in hook. */
export interface McpSignIn {
  rows: Record<string, RowSignIn>
  /** One attempt at a time: every other sign-in action waits. */
  busy: boolean
  all: AllProgress | null
  /**
   * Start one row's sign-in. `attemptOnly` forces OpenCode's own attempt flow,
   * for a server the app does not own even if its name is one the broker knows.
   */
  start: (server: string, name: string, opener: HTMLElement | null, attemptOnly?: boolean) => void
  cancel: (server: string) => void
  startAll: (servers: string[], title: string, skipped?: number) => void
  cancelAll: () => void
  dialog: SignInDialog
}

/** The stop flag and pending poll sleep of one attempt. */
export interface AttemptToken {
  stopped: boolean
  /** The pending poll sleep, so a stop can clear it. */
  timer: ReturnType<typeof setTimeout> | null
  /** Resolves the pending sleep when a stop clears it. */
  wake: (() => void) | null
  /** Settles a pending code prompt when the flow stops, on any stop path. */
  onStop: (() => void) | null
}

/** The settled state of an attempt, or that the page stopped waiting for it. */
export type WaitOutcome = McpAuthStatus | { status: 'cancelled' }

/** The id of the server list, the last place focus can land after a row goes. */
export const MCP_SERVER_LIST_ID = 'mcp-server-list'

/** When to use: turn a thrown value into the sentence a status region shows. */
export function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

/** When to use: drop the state of one row, keeping the same object when it had none. */
export function withoutRow(
  rows: Record<string, RowSignIn>,
  server: string
): Record<string, RowSignIn> {
  if (rows[server] === undefined) return rows
  const next = { ...rows }
  delete next[server]
  return next
}

/**
 * When to use: turn a settled attempt that did not complete into the sentence
 * its row, or the announcement of its preset, carries.
 */
export function failureCopy(outcome: WaitOutcome): string {
  if (outcome.status === 'expired') return label('settings.mcp.authExpired')
  if (outcome.status === 'failed') return outcome.message ?? label('settings.mcp.status.failed')
  return label('settings.mcp.cancel')
}

/** When to use: check whether a flow may still write state and announce. */
export function live(alive: React.RefObject<boolean>, token: AttemptToken): boolean {
  return alive.current && !token.stopped
}

/** When to use: a stable key for one bot or chat, so a stale prompt never submits. */
export function targetScope(target: McpAuthTarget | null): string | null {
  if (!target) return null
  return 'chatID' in target ? `chat:${target.chatID}` : `bot:${target.botID}`
}

/** When to use: a flag the page clears on unmount, so late awaits write nothing. */
export function useAlive(): React.RefObject<boolean> {
  const alive = useRef(true)
  // The setup re-arms it, so a StrictMode remount is not mistaken for an unmount.
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  return alive
}

/** Wait one poll interval, unless the token stops first. */
function sleep(token: AttemptToken, ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (token.stopped) {
      resolve()
      return
    }
    token.timer = setTimeout(() => {
      token.timer = null
      token.wake = null
      resolve()
    }, ms)
    token.wake = (): void => resolve()
  })
}

/**
 * When to use: stop one attempt — it clears any pending poll sleep, wakes the
 * wait at once, and settles a pending code prompt. Safe to call repeatedly, and
 * from an unmount cleanup.
 */
function stopToken(token: AttemptToken): void {
  token.stopped = true
  if (token.timer !== null) {
    clearTimeout(token.timer)
    token.timer = null
  }
  const wake = token.wake
  token.wake = null
  if (wake) wake()
  const onStop = token.onStop
  token.onStop = null
  if (onStop) onStop()
}

/** When to use: refresh the statuses of the page, then announce a finished sign-in. */
export async function confirmSignedIn(
  shown: string,
  reload: () => Promise<void>,
  announce: (outcome: PresetOutcome) => void,
  still: () => boolean
): Promise<void> {
  await reload()
  if (!still()) return
  // `reload()` resolves after `setResult`, not after React commits: the statuses
  // and this announcement land in the same batch, and the generation watermark
  // in `useMcpStatuses` stops a stale read from overwriting a newer one.
  announce({
    kind: 'applied',
    name: shown,
    message: label('settings.mcp.authSuccess', { name: shown })
  })
}

/** Ask the server once whether an attempt finished. */
async function readAttempt(target: McpAuthTarget, attempt: McpAuthAttempt): Promise<WaitOutcome> {
  try {
    return await window.api.mcpAuthStatus({
      ...target,
      integrationID: attempt.integrationID,
      attemptID: attempt.attemptID
    })
  } catch (cause) {
    return { status: 'failed', message: messageOf(cause) }
  }
}

/**
 * When to use: poll one attempt every two seconds until it settles, expires, or
 * the page stops waiting. The read always comes first, so a completion that
 * lands inside the last sleep still wins over the deadline.
 */
export async function waitForAttempt(
  target: McpAuthTarget,
  attempt: McpAuthAttempt,
  token: AttemptToken
): Promise<WaitOutcome> {
  for (;;) {
    const outcome = await readAttempt(target, attempt)
    if (token.stopped) return { status: 'cancelled' }
    if (outcome.status !== 'pending') return outcome
    if (Date.now() >= attempt.expires) return { status: 'expired' }
    await sleep(token, POLL_MS)
    if (token.stopped) return { status: 'cancelled' }
  }
}

/** Tell main to forget an attempt; best-effort, since it expires regardless. */
export async function cancelAttempt(target: McpAuthTarget, attempt: McpAuthAttempt): Promise<void> {
  try {
    await window.api.cancelMcpAuth({
      ...target,
      integrationID: attempt.integrationID,
      attemptID: attempt.attemptID
    })
  } catch {
    // Cancelling is best-effort: the attempt expires on its own.
  }
}

/**
 * When to use: hold the single attempt slot of the page while a flow is open, so no
 * second sign-in can start beside it. Stops and clears its timer on unmount.
 */
export function useAttemptToken(): {
  acquire: () => AttemptToken | null
  release: (token: AttemptToken) => void
  stop: () => void
} {
  const current = useRef<AttemptToken | null>(null)

  // Unmount takes the same stop path as Cancel, so no timer outlives the page.
  useEffect(
    () => () => {
      if (current.current) stopToken(current.current)
    },
    []
  )

  const acquire: () => AttemptToken | null = () => {
    if (current.current) return null
    current.current = { stopped: false, timer: null, wake: null, onStop: null }
    return current.current
  }
  const release = (token: AttemptToken): void => {
    if (current.current === token) current.current = null
  }
  const stop = (): void => {
    if (current.current) stopToken(current.current)
  }
  return { acquire, release, stop }
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { McpAuthAttempt, McpServerConfig } from '../../../../shared/mcp'
import type { PresetOutcome } from './mcp-presets-data'
import { usesMcpBroker } from './google-workspace-setup'
import { startAttempt } from './mcp-attempt-start'
import { useCodePrompt, type CodePromptApi } from './mcp-sign-in-code'
import {
  cancelAttempt,
  confirmSignedIn,
  failureCopy,
  live,
  MCP_SERVER_LIST_ID,
  messageOf,
  useAlive,
  useAttemptToken,
  waitForAttempt,
  withoutRow,
  type AllProgress,
  type AttemptToken,
  type McpAuthTarget,
  type McpSignIn,
  type RowSignIn,
  type RowSignInProps,
  type WaitOutcome
} from './mcp-sign-in'

/** Where the page container waits for focus when no row or list is left. */
export const MCP_SETTINGS_ID = 'mcp-settings'

/** An element focus can actually land on: still mounted and not disabled. */
function usable(element: HTMLElement | null): element is HTMLElement {
  if (!element?.isConnected) return false
  return !(element as HTMLButtonElement).disabled
}

/**
 * Focus returns to the control that opened the dialog. Its row is often gone by
 * then, so fall back to the row captured before the refresh, then the server
 * list, then the settings section — all of which exist in any list state.
 */
function restoreFocus(opener: HTMLElement | null, row: HTMLElement | null): void {
  if (usable(opener)) {
    opener.focus()
    return
  }
  if (usable(row)) {
    row.focus()
    return
  }
  const list = document.getElementById(MCP_SERVER_LIST_ID)
  if (usable(list)) {
    list.focus()
    return
  }
  document.getElementById(MCP_SETTINGS_ID)?.focus()
}

/**
 * Focus returns to the control that opened the code dialog once it closes. The
 * opener and its row are captured on start, before any refresh can remove them.
 */
function useFocusReturn(open: boolean): { setOpener: (button: HTMLElement | null) => void } {
  const openerRef = useRef<HTMLElement | null>(null)
  const rowRef = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!open && wasOpen.current) {
      restoreFocus(openerRef.current, rowRef.current)
      // Both are spent: a later dialog must not borrow the previous row.
      openerRef.current = null
      rowRef.current = null
    }
    wasOpen.current = open
  }, [open])
  return {
    setOpener: (button) => {
      openerRef.current = button
      rowRef.current = (button?.closest('li') as HTMLElement | null) ?? null
    }
  }
}

interface SingleSignIn {
  rows: Record<string, RowSignIn>
  starting: boolean
  start: (server: string, shown: string, opener: HTMLElement | null, attemptOnly?: boolean) => void
  cancel: (server: string) => void
}

/**
 * Sign one Google row in through the app's broker. No attempt is opened: main
 * runs the flow in the browser and keeps the token, so `after` says what still
 * has to happen here once it settles. A stop during the call cannot abort it;
 * the caller sees `still` turn false and leaves the rest of the queue.
 */
async function brokerSignIn(args: {
  server: string
  alive: React.RefObject<boolean>
  attemptToken: AttemptToken
  /** What the caller still needs, e.g. a row reload; skipped once stopped. */
  after?: (still: () => boolean) => Promise<void>
  /** Given when this call owns the attempt slot; the bulk run releases its own. */
  release?: (token: AttemptToken) => void
}): Promise<void> {
  const still = (): boolean => live(args.alive, args.attemptToken)
  try {
    await window.api.authorizeMcpBroker({ name: args.server })
    if (still() && args.after) await args.after(still)
  } finally {
    if (args.release) args.release(args.attemptToken)
  }
}

/** Settle one row flow: a failure lands on its row, the busy flag always clears. */
function guardRowFlow(
  flow: Promise<void>,
  state: {
    server: string
    alive: React.RefObject<boolean>
    attemptToken: AttemptToken
    setRows: React.Dispatch<React.SetStateAction<Record<string, RowSignIn>>>
    setStarting: (starting: boolean) => void
  }
): void {
  void flow
    .catch((cause: unknown) => {
      if (!state.alive.current || state.attemptToken.stopped) return
      const message = messageOf(cause)
      state.setRows((current) => ({ ...current, [state.server]: { kind: 'failed', message } }))
    })
    .finally(() => {
      // Unmount writes nothing; a cancelled flow only clears its busy flag.
      if (state.alive.current) state.setStarting(false)
    })
}

/** Report a waited attempt: clear the row it succeeded for, keep its failure. */
async function settleWait(args: {
  outcome: WaitOutcome
  server: string
  shown: string
  still: () => boolean
  setRows: React.Dispatch<React.SetStateAction<Record<string, RowSignIn>>>
  reload: () => Promise<void>
  announce: (outcome: PresetOutcome) => void
}): Promise<void> {
  if (args.outcome.status === 'complete') {
    args.setRows((current) => withoutRow(current, args.server))
    await confirmSignedIn(args.shown, args.reload, args.announce, args.still)
  } else if (args.outcome.status !== 'cancelled') {
    const message = failureCopy(args.outcome)
    args.setRows((current) => ({ ...current, [args.server]: { kind: 'failed', message } }))
  }
}

/** What both sign-in hooks need; declared once so the shapes cannot drift apart. */
interface SignInDeps {
  target: McpAuthTarget | null
  alive: React.RefObject<boolean>
  reload: () => Promise<void>
  announce: (outcome: PresetOutcome) => void
  token: ReturnType<typeof useAttemptToken>
  code: CodePromptApi
}

/** The attempt of one server: start it, wait for it, or stop waiting. */
function useSingleSignIn({
  target,
  alive,
  reload,
  announce,
  token,
  code
}: SignInDeps): SingleSignIn {
  const [rows, setRows] = useState<Record<string, RowSignIn>>({})
  const [starting, setStarting] = useState(false)
  const focus = useFocusReturn(code.code !== null)

  const run = async (attemptToken: AttemptToken, server: string, shown: string): Promise<void> => {
    if (!target) return
    const still = (): boolean => live(alive, attemptToken)
    try {
      const attempt = await startAttempt(target, server)
      // An attempt nobody will wait for is cancelled, never dropped on main.
      if (!alive.current || attemptToken.stopped) {
        await cancelAttempt(target, attempt)
        return
      }
      if (attempt.mode === 'code' || attempt.paste) {
        const result = await code.open({ attempt, shown, token: attemptToken })
        if (!alive.current) return
        if (result.status === 'complete') {
          if (!still()) return
          await confirmSignedIn(shown, reload, announce, still)
        } else if (result.status === 'failed') {
          if (!still()) return
          setRows((current) => ({
            ...current,
            [server]: { kind: 'failed', message: result.message }
          }))
        }
        return
      }
      setRows((current) => ({ ...current, [server]: { kind: 'waiting', attempt } }))
      const outcome = await waitForAttempt(target, attempt, attemptToken)
      if (!alive.current) return
      if (still()) {
        await settleWait({ outcome, server, shown, still, setRows, reload, announce })
      }
    } finally {
      token.release(attemptToken)
    }
  }

  const start = (
    server: string,
    shown: string,
    button: HTMLElement | null,
    attemptOnly = false
  ): void => {
    if (!target || server === '') return
    const attemptToken = token.acquire()
    if (!attemptToken) return
    focus.setOpener(button)
    setRows((current) => withoutRow(current, server))
    setStarting(true)
    const flow =
      !attemptOnly && usesMcpBroker(server)
        ? brokerSignIn({
            server,
            alive,
            attemptToken,
            release: token.release,
            after: (still) => confirmSignedIn(shown, reload, announce, still)
          })
        : run(attemptToken, server, shown)
    guardRowFlow(flow, { server, alive, attemptToken, setRows, setStarting })
  }

  const cancel = (server: string): void => {
    const row = rows[server]
    if (!row || row.kind !== 'waiting' || !target) return
    token.stop()
    setRows((current) => withoutRow(current, server))
    void cancelAttempt(target, row.attempt)
  }

  return { rows, starting, start, cancel }
}

/** The attempt of one preset member, through the code dialog when it needs one. */
async function memberOutcome(
  auth: McpAuthTarget,
  attempt: McpAuthAttempt,
  token: AttemptToken,
  code: CodePromptApi,
  shown: string
): Promise<WaitOutcome> {
  if (attempt.mode !== 'code' && !attempt.paste) return waitForAttempt(auth, attempt, token)
  const result = await code.open({ attempt, shown, token })
  if (result.status === 'complete') return { status: 'complete' }
  if (result.status === 'cancelled') return { status: 'cancelled' }
  return { status: 'failed', message: result.message }
}

/**
 * One member of a bulk run: Google's servers are signed in by the app's broker,
 * which opens no attempt and leaves nothing to cancel; the rest open one.
 */
async function runMember(args: {
  auth: McpAuthTarget
  server: string
  alive: React.RefObject<boolean>
  attemptToken: AttemptToken
  code: CodePromptApi
  /** The attempt of the member in flight, so Cancel can stop it. */
  current: { current: McpAuthAttempt | null }
}): Promise<WaitOutcome> {
  if (usesMcpBroker(args.server)) {
    await brokerSignIn({ server: args.server, alive: args.alive, attemptToken: args.attemptToken })
    return { status: args.attemptToken.stopped ? 'cancelled' : 'complete' }
  }
  const attempt = await startAttempt(args.auth, args.server)
  // An attempt nobody will wait for is cancelled, never dropped on main.
  if (!args.alive.current || args.attemptToken.stopped) {
    await cancelAttempt(args.auth, attempt)
    return { status: 'cancelled' }
  }
  args.current.current = attempt
  const outcome = await memberOutcome(args.auth, attempt, args.attemptToken, args.code, args.server)
  args.current.current = null
  return outcome
}

/** The runs of a preset: one attempt at a time, in preset order. */
function useSignInAll({
  target,
  alive,
  reload,
  announce,
  token,
  code
}: SignInDeps): {
  progress: AllProgress | null
  start: (servers: string[], title: string) => void
  cancel: () => void
} {
  const [progress, setProgress] = useState<AllProgress | null>(null)
  const current = useRef<McpAuthAttempt | null>(null)

  const run = async (
    attemptToken: AttemptToken,
    servers: string[],
    title: string,
    skipped: number,
    auth: McpAuthTarget
  ): Promise<void> => {
    const total = servers.length
    let done = 0
    let cancelled = false
    let reason: string | null = null
    setProgress({ done, total })
    try {
      for (const server of servers) {
        if (!alive.current) return
        if (attemptToken.stopped) {
          cancelled = true
          break
        }
        const outcome = await runMember({
          auth,
          server,
          alive,
          attemptToken,
          code,
          current
        })
        if (!alive.current) return
        if (attemptToken.stopped) {
          cancelled = true
          break
        }
        if (outcome.status === 'complete') {
          done += 1
          setProgress({ done, total })
          continue
        }
        if (outcome.status === 'cancelled') {
          cancelled = true
          break
        }
        reason = failureCopy(outcome)
        break
      }
    } catch (cause) {
      if (alive.current) reason = messageOf(cause)
    }
    try {
      if (!alive.current) return
      setProgress(null)
      await reload()
      if (!alive.current) return
      if (cancelled || attemptToken.stopped) {
        announce({
          kind: 'error',
          name: title,
          message: label('settings.mcp.signInCancelled', { done, total })
        })
      } else if (reason === null) {
        announce({
          kind: 'applied',
          name: title,
          message:
            skipped > 0
              ? label('settings.mcp.authAllSkipped', { done, total })
              : label('settings.mcp.authAllSuccess')
        })
      } else {
        announce({
          kind: 'error',
          name: title,
          message: label('settings.mcp.signInStopped', { done, total, reason })
        })
      }
    } finally {
      // Released only after the run's own refresh and announcement, so the next
      // flow cannot start inside this one's tail.
      token.release(attemptToken)
    }
  }

  const start = (servers: string[], title: string, skipped = 0): void => {
    if (!target || servers.length === 0) return
    const attemptToken = token.acquire()
    if (!attemptToken) return
    void run(attemptToken, servers, title, skipped, target)
  }

  const cancel = (): void => {
    // The stop settles a waiting code prompt through its own `onStop`.
    token.stop()
    const attempt = current.current
    if (attempt && target) void cancelAttempt(target, attempt)
  }

  return { progress, start, cancel }
}

/**
 * When to use: drive MCP sign-in from the settings page — the attempt of one row, a
 * sequential sign-in of a preset, and the paste-code dialog, with a single attempt
 * open at a time.
 */
export function useMcpSignIn({
  botID,
  chatID,
  reload,
  announce
}: {
  botID: string | null
  chatID: string | null
  reload: () => Promise<void>
  announce: (outcome: PresetOutcome) => void
}): McpSignIn {
  const target: McpAuthTarget | null = chatID ? { chatID } : botID ? { botID } : null
  const alive = useAlive()
  const token = useAttemptToken()
  const code = useCodePrompt({ target, alive })
  const single = useSingleSignIn({ target, alive, reload, announce, token, code })
  const all = useSignInAll({ target, alive, reload, announce, token, code })
  const waiting = useMemo(
    () => Object.values(single.rows).some((row) => row.kind === 'waiting'),
    [single.rows]
  )

  return {
    rows: single.rows,
    busy: single.starting || waiting || code.code !== null || all.progress !== null,
    all: all.progress,
    start: single.start,
    cancel: single.cancel,
    startAll: all.start,
    cancelAll: all.cancel,
    dialog: {
      open: code.code !== null,
      attempt: code.code?.attempt ?? null,
      saving: code.saving,
      error: code.error,
      onClose: code.close,
      onSubmit: code.submit
    }
  }
}

/**
 * When to use: build the sign-in props for one server row. `attemptOnly` is set
 * for a server the app does not own, whose row must use OpenCode's attempt flow
 * even if its name is one the broker knows.
 */
export function rowSignIn(
  api: McpSignIn,
  server: Pick<McpServerConfig, 'name' | 'title'>,
  attemptOnly = false
): RowSignInProps {
  const name = server.title ?? server.name
  return {
    name,
    state: api.rows[server.name],
    busy: api.busy,
    onStart: (opener) => api.start(server.name, name, opener, attemptOnly),
    onCancel: () => api.cancel(server.name)
  }
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { McpAuthAttempt, McpServerConfig } from '../../../../shared/mcp'
import type { PresetOutcome } from './mcp-presets-data'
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
  start: (server: string, shown: string, opener: HTMLElement | null) => void
  cancel: (server: string) => void
}

/** The attempt of one server: start it, wait for it, or stop waiting. */
function useSingleSignIn({
  target,
  alive,
  reload,
  announce,
  token,
  code,
  setError
}: {
  target: McpAuthTarget | null
  alive: React.RefObject<boolean>
  reload: () => Promise<void>
  announce: (outcome: PresetOutcome) => void
  token: ReturnType<typeof useAttemptToken>
  code: CodePromptApi
  setError: (message: string | null) => void
}): SingleSignIn {
  const [rows, setRows] = useState<Record<string, RowSignIn>>({})
  const [starting, setStarting] = useState(false)
  const focus = useFocusReturn(code.code !== null)

  const run = async (attemptToken: AttemptToken, server: string, shown: string): Promise<void> => {
    if (!target) return
    const still = (): boolean => live(alive, attemptToken)
    try {
      const attempt = await window.api.startMcpAuth({ ...target, server })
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
      if (outcome.status === 'complete') {
        if (!still()) return
        setRows((current) => withoutRow(current, server))
        await confirmSignedIn(shown, reload, announce, still)
      } else if (outcome.status !== 'cancelled') {
        if (!still()) return
        setRows((current) => ({
          ...current,
          [server]: { kind: 'failed', message: failureCopy(outcome) }
        }))
      }
    } finally {
      token.release(attemptToken)
    }
  }

  const start = (server: string, shown: string, button: HTMLElement | null): void => {
    if (!target || server === '') return
    const attemptToken = token.acquire()
    if (!attemptToken) return
    focus.setOpener(button)
    setError(null)
    setRows((current) => withoutRow(current, server))
    setStarting(true)
    void run(attemptToken, server, shown)
      .catch((cause: unknown) => {
        if (alive.current && !attemptToken.stopped) setError(messageOf(cause))
      })
      .finally(() => {
        // Unmount writes nothing; a cancelled flow only clears its busy flag.
        if (alive.current) setStarting(false)
      })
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

/** The runs of a preset: one attempt at a time, in preset order. */
function useSignInAll({
  target,
  alive,
  reload,
  announce,
  token,
  code
}: {
  target: McpAuthTarget | null
  alive: React.RefObject<boolean>
  reload: () => Promise<void>
  announce: (outcome: PresetOutcome) => void
  token: ReturnType<typeof useAttemptToken>
  code: CodePromptApi
}): {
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
        const attempt = await window.api.startMcpAuth({ ...auth, server })
        // An attempt nobody will wait for is cancelled, never dropped on main.
        if (!alive.current) {
          await cancelAttempt(auth, attempt)
          return
        }
        if (attemptToken.stopped) {
          await cancelAttempt(auth, attempt)
          cancelled = true
          break
        }
        current.current = attempt
        const outcome = await memberOutcome(auth, attempt, attemptToken, code, server)
        current.current = null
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
        announce({ kind: 'applied', name: title, message: label('settings.mcp.authAllSuccess') })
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

  const start = (servers: string[], title: string): void => {
    if (!target || servers.length === 0) return
    const attemptToken = token.acquire()
    if (!attemptToken) return
    void run(attemptToken, servers, title, target)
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
  const [error, setError] = useState<string | null>(null)
  const code = useCodePrompt({ target, alive })
  const single = useSingleSignIn({ target, alive, reload, announce, token, code, setError })
  const all = useSignInAll({ target, alive, reload, announce, token, code })
  const waiting = useMemo(
    () => Object.values(single.rows).some((row) => row.kind === 'waiting'),
    [single.rows]
  )

  return {
    rows: single.rows,
    busy: single.starting || waiting || code.code !== null || all.progress !== null,
    error,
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

/** When to use: build the sign-in props for one app-owned server row. */
export function rowSignIn(
  api: McpSignIn,
  server: Pick<McpServerConfig, 'name' | 'title'>
): RowSignInProps {
  const name = server.title ?? server.name
  return {
    name,
    state: api.rows[server.name],
    busy: api.busy,
    onStart: (opener) => api.start(server.name, name, opener),
    onCancel: () => api.cancel(server.name)
  }
}

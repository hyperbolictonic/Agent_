import { useRef, useState } from 'react'
import type { McpAuthAttempt } from '../../../../shared/mcp'
import {
  cancelAttempt,
  live,
  messageOf,
  targetScope,
  type AttemptToken,
  type McpAuthTarget
} from './mcp-sign-in'

/** What the paste-code dialog settled on, for the flow that was waiting. */
export type CodeResult =
  { status: 'complete' } | { status: 'cancelled' } | { status: 'failed'; message: string }

/** The attempt that is waiting for a pasted authorization code. */
export interface CodePrompt {
  attempt: McpAuthAttempt
  /** The name shown to the user, reused in the success announcement. */
  shown: string
  /** The flow that opened the dialog, so a stop settles it. */
  token: AttemptToken
  /** The workspace the attempt belongs to, so a later scope change cannot misroute it. */
  target: McpAuthTarget
  scope: string
}

/** What the page and its flows need from the code prompt. */
export interface CodePromptApi {
  code: CodePrompt | null
  saving: boolean
  error: string | null
  open: (prompt: {
    attempt: McpAuthAttempt
    shown: string
    token: AttemptToken
  }) => Promise<CodeResult>
  close: () => void
  submit: (value: string) => void
}

/** The one pending prompt: who owns it, and how its flow is settled. */
function useSettler(): {
  begin: (token: AttemptToken) => Promise<CodeResult>
  settle: (result: CodeResult, token: AttemptToken | null) => boolean
} {
  const resolver = useRef<((result: CodeResult) => void) | null>(null)
  const owner = useRef<AttemptToken | null>(null)

  /**
   * Settle the prompt exactly once. A stale token — one a newer prompt has
   * replaced — cannot settle it, and a stopped submission is never a success.
   */
  const settle = (result: CodeResult, token: AttemptToken | null): boolean => {
    if (token && owner.current !== token) return false
    owner.current = null
    const resolve = resolver.current
    resolver.current = null
    if (token) token.onStop = null
    const settled: CodeResult =
      result.status === 'complete' && token?.stopped ? { status: 'cancelled' } : result
    if (resolve) resolve(settled)
    return true
  }

  const begin = (token: AttemptToken): Promise<CodeResult> => {
    owner.current = token
    return new Promise((resolve) => {
      resolver.current = resolve
    })
  }

  return { begin, settle }
}

/**
 * When to use: own the paste-code dialog of the MCP settings page — what it
 * shows, what it settled on, and when a stop ends it.
 */
export function useCodePrompt({
  target,
  alive
}: {
  target: McpAuthTarget | null
  alive: React.RefObject<boolean>
}): CodePromptApi {
  const [code, setCode] = useState<CodePrompt | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { begin, settle } = useSettler()
  const scope = targetScope(target)

  /** Close the dialog and settle its flow; unmount writes nothing at all. */
  const finish = (result: CodeResult, token: AttemptToken | null): boolean => {
    if (!settle(result, token)) return false
    if (alive.current) {
      setCode(null)
      setError(null)
      setSaving(false)
    }
    return true
  }

  const open = (prompt: {
    attempt: McpAuthAttempt
    shown: string
    token: AttemptToken
  }): Promise<CodeResult> => {
    if (!target || !scope || prompt.token.stopped) {
      return Promise.resolve({ status: 'cancelled' })
    }
    setError(null)
    setCode({ ...prompt, target, scope })
    // A stop that arrives while the dialog waits settles it, wherever it starts.
    prompt.token.onStop = () => finish({ status: 'cancelled' }, prompt.token)
    return begin(prompt.token)
  }

  const close = (): void => {
    const prompt = code
    if (!prompt) return
    if (!finish({ status: 'cancelled' }, prompt.token)) return
    void cancelAttempt(prompt.target, prompt.attempt)
  }

  const submit = async (value: string): Promise<void> => {
    const prompt = code
    if (!prompt) return
    if (!live(alive, prompt.token) || prompt.scope !== scope) {
      finish({ status: 'cancelled' }, prompt.token)
      return
    }
    setSaving(true)
    setError(null)
    try {
      await window.api.completeMcpAuth({
        ...prompt.target,
        integrationID: prompt.attempt.integrationID,
        attemptID: prompt.attempt.attemptID,
        code: value
      })
    } catch (cause) {
      if (!live(alive, prompt.token)) {
        finish({ status: 'cancelled' }, prompt.token)
        return
      }
      setError(messageOf(cause))
      setSaving(false)
      return
    }
    finish(
      live(alive, prompt.token) ? { status: 'complete' } : { status: 'cancelled' },
      prompt.token
    )
  }

  return { code, saving, error, open, close, submit }
}

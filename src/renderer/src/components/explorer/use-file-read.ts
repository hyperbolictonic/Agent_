import { useEffect, useState } from 'react'
import type { FileReadResult } from '../../../../shared/workspace'
import type { TreeTarget } from './target'

/** What the viewer knows about the selected file: in flight, readable, or refused. */
export type ReadState =
  { kind: 'loading' } | { kind: 'ready'; file: FileReadResult } | { kind: 'error'; message: string }

/** Read the selected workspace file, keeping the last answer until the next lands. */
export function useFileRead(
  target: TreeTarget,
  path: string | null,
  enabled = true
): ReadState | null {
  const scope = 'chatID' in target ? target.chatID : target.botID
  const key = path && enabled ? `${scope}:${path}` : null
  const [result, setResult] = useState<{ key: string; state: ReadState } | null>(null)

  useEffect(() => {
    if (!path || !key) return
    let active = true
    void window.api
      .readFile({ ...target, path })
      .then((file) => {
        if (active) setResult({ key, state: { kind: 'ready', file } })
      })
      .catch((cause: unknown) => {
        if (!active) return
        const raw = cause instanceof Error ? cause.message : String(cause)
        setResult({
          key,
          state: {
            kind: 'error',
            message: /ENOENT/.test(raw) ? 'This file no longer exists.' : raw
          }
        })
      })
    return () => {
      active = false
    }
  }, [key, path, target])

  return key !== null && result?.key === key ? result.state : null
}

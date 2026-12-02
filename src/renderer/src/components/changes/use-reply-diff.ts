import { useCallback, useEffect, useState } from 'react'
import type { TurnFileDiff } from '../../../../shared/git'

/** Which reply the Changes panel should show, bracketed by user messages. */
export interface ReplyDiffRequest {
  sessionID: string
  from: string
  /** The user message that ends the window; omitted for the latest reply. */
  to?: string
  files: number
}

interface ReplyDiffResult {
  files: TurnFileDiff[]
  error: string | null
  /** True once a response for this request arrived. */
  loaded: boolean
}

/** The files one reply changed, read from its snapshot pair. */
export function useReplyDiff(request: ReplyDiffRequest | null): ReplyDiffResult {
  const [result, setResult] = useState<{
    key: string
    files: TurnFileDiff[]
    error: string | null
  }>({ key: '', files: [], error: null })

  const key = request ? `${request.sessionID}:${request.from}:${request.to ?? ''}` : null
  const load = useCallback(() => {
    if (!request || !key) return
    let active = true
    void window.api
      .sessionDiff({
        sessionID: request.sessionID,
        from: request.from,
        ...(request.to ? { to: request.to } : {})
      })
      .then((files) => {
        if (active) setResult({ key, files, error: null })
      })
      .catch((cause: unknown) => {
        if (!active) return
        setResult({
          key,
          files: [],
          error: cause instanceof Error ? cause.message : String(cause)
        })
      })
    return () => {
      active = false
    }
  }, [key, request])

  useEffect(load, [load])

  const current = key !== null && result.key === key ? result : null
  return {
    files: current?.files ?? [],
    error: current?.error ?? null,
    loaded: current !== null
  }
}

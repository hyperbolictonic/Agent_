import { useCallback, useEffect, useState } from 'react'
import type { TurnFileDiff } from '../../../../shared/git'

/** Which reply the Changes panel should show, bracketed by user messages. */
export interface ReplyDiffRequest {
  sessionID: string
  from: string
  /** The user message that ends the window; omitted for the latest reply. */
  to?: string
  /** The files that reply recorded, so later work in the window is not claimed. */
  paths: string[]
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

  const sessionID = request?.sessionID ?? null
  const from = request?.from ?? null
  const to = request?.to ?? null
  const paths = request?.paths.join('\n') ?? null
  const key =
    sessionID && from && paths !== null ? `${sessionID}:${from}:${to ?? ''}:${paths}` : null

  const load = useCallback(() => {
    if (!sessionID || !from || paths === null || !key) return
    const wanted = paths.split('\n')
    let active = true
    void window.api
      .sessionDiff({ sessionID, from, ...(to ? { to } : {}) })
      .then((files) => {
        if (active) {
          // The window can span later replies; only this reply's files belong here.
          const own = files.filter((file) => wanted.includes(file.file))
          setResult({ key, files: own, error: null })
        }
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
  }, [from, key, paths, sessionID, to])

  useEffect(load, [load])

  const current = key !== null && result.key === key ? result : null
  return {
    files: current?.files ?? [],
    error: current?.error ?? null,
    loaded: current !== null
  }
}

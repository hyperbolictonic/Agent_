import { useCallback, useEffect, useState } from 'react'
import type { GitChange } from '../../../../shared/git'

/** The workspace a change list belongs to: exactly one of an agent or a chat. */
export type DiffTarget = { chatID: string } | { botID: string }

interface ChangesResult {
  files: GitChange[]
  error: string | null
  /** True once a response for the current target has arrived. */
  loaded: boolean
  refresh: () => void
}

/** Load the workspace's uncommitted changes, and reload on refresh. */
export function useChanges(target: DiffTarget | null): ChangesResult {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<{
    key: string
    files: GitChange[]
    error: string | null
  }>({ key: '', files: [], error: null })

  const scope = target ? ('chatID' in target ? target.chatID : target.botID) : null
  const key = scope === null ? null : `${scope}:${version}`

  useEffect(() => {
    if (!target || !key) return
    let active = true
    void window.api
      .listGitChanges(target)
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
  }, [key, target])

  const refresh = useCallback(() => setVersion((value) => value + 1), [])
  const current = key !== null && result.key === key ? result : null

  return {
    files: current?.files ?? [],
    error: current?.error ?? null,
    loaded: current !== null,
    refresh
  }
}

import { useEffect, useState } from 'react'
import type { GitDiff } from '../../../../shared/git'
import type { TreeTarget } from './target'

interface FileDiffResult {
  diff: GitDiff | null
  error: string | null
  /** True once a response for this file arrived. */
  loaded: boolean
}

/** The working-tree diff for one file, loaded only while the Diff view asks. */
export function useFileDiff(
  target: TreeTarget,
  path: string | null,
  enabled: boolean
): FileDiffResult {
  const [result, setResult] = useState<{
    key: string
    diff: GitDiff | null
    error: string | null
  }>({ key: '', diff: null, error: null })

  const scope = 'chatID' in target ? target.chatID : target.botID
  const key = path && enabled ? `${scope}:${path}` : null

  useEffect(() => {
    if (!path || !key) return
    let active = true
    void window.api
      .gitDiff({ ...target, path })
      .then((diff) => {
        if (active) setResult({ key, diff, error: null })
      })
      .catch((cause: unknown) => {
        if (!active) return
        setResult({
          key,
          diff: null,
          error: cause instanceof Error ? cause.message : String(cause)
        })
      })
    return () => {
      active = false
    }
  }, [key, path, target])

  const current = key !== null && result.key === key ? result : null
  return {
    diff: current?.diff ?? null,
    error: current?.error ?? null,
    loaded: current !== null
  }
}

import { useEffect, useState } from 'react'
import { HintText } from '@/components/common'
import type { GitDiff } from '../../../../shared/git'
import { DiffView } from './diff-view'

type DiffTarget = { chatID: string } | { botID: string }

/** One file's patch, loaded when it is selected. */
export function ChangeDiff({
  target,
  path
}: {
  target: DiffTarget
  path: string
}): React.JSX.Element {
  const key = `${'chatID' in target ? target.chatID : target.botID}:${path}`
  const [result, setResult] = useState<{
    key: string
    diff: GitDiff | null
    error: string | null
  }>({ key: '', diff: null, error: null })

  useEffect(() => {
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

  if (result.key !== key) {
    return (
      <div className="p-3">
        <HintText>Loading…</HintText>
      </div>
    )
  }
  if (result.error) {
    return (
      <div className="p-3">
        <HintText tone="danger">{result.error}</HintText>
      </div>
    )
  }
  if (!result.diff) {
    return (
      <div className="p-3">
        <HintText>No diff.</HintText>
      </div>
    )
  }
  return <DiffView diff={result.diff} />
}

import { useEffect, useState } from 'react'
import type { FileInfo } from '../../../../shared/workspace'
import type { TreeTarget } from './target'

/**
 * When to use: the viewer header needs a file's size without decoding it,
 * such as a PDF that must never be read as text.
 */
export function useFileInfo(target: TreeTarget, path: string | null): FileInfo | null {
  const scope = 'chatID' in target ? target.chatID : target.botID
  const key = path ? `${scope}:${path}` : null
  const [info, setInfo] = useState<{ key: string; value: FileInfo } | null>(null)

  useEffect(() => {
    if (!path || !key) return
    let active = true
    void window.api
      .workspaceFileInfo({ ...target, path })
      .then((value) => {
        if (active) setInfo({ key, value })
      })
      .catch(() => {
        // The header size is optional; a missing file shows its own error.
      })
    return () => {
      active = false
    }
  }, [key, path, target])

  return key !== null && info?.key === key ? info.value : null
}

import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'

/** How long one control shows the check mark after a copy. */
const COPIED_MS = 1500

/** Copy-path feedback: which control just copied, and what a screen reader heard. */
export interface CopyPathState {
  /** The id of the control showing the check mark, or null. */
  copied: string | null
  /** The announcement for the live region; empty until something is copied. */
  message: string
  /** Copy the file path for the named image, under a stable control id. */
  copy: (id: string, path: string, name: string) => void
}

/**
 * When to use: give a copy-path control its check-mark feedback and polite
 * announcement. One control shows the check at a time; copying again restarts
 * the timer, and unmounting clears it.
 */
export function useCopyPath(): CopyPathState {
  const [copied, setCopied] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    []
  )

  const copy = (id: string, path: string, name: string): void => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    const settle = (shown: string | null, text: string): void => {
      setCopied(shown)
      setMessage(text)
      timer.current = window.setTimeout(() => {
        setCopied(null)
        setMessage('')
        timer.current = null
      }, COPIED_MS)
    }
    try {
      navigator.clipboard.writeText(path).then(
        () => settle(id, label('chat.image.copiedPath', { name })),
        () => settle(null, label('chat.image.copyFailed', { name }))
      )
    } catch {
      settle(null, label('chat.image.copyFailed', { name }))
    }
  }

  return { copied, message, copy }
}

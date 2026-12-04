import { useEffect, useRef, useState } from 'react'

/** How the cron preview resolved for the dialog. */
export type CronPreviewState =
  | { kind: 'idle' }
  | { kind: 'pending' }
  | { kind: 'invalid' }
  | { kind: 'error' }
  | { kind: 'valid'; nextAt: number }

/** The preview plus the exact expression it describes. */
export interface CronPreview {
  /** The trimmed expression the state belongs to. */
  cron: string
  state: CronPreviewState
}

/** How long typing pauses before the form asks the scheduler for a preview. */
const PREVIEW_DEBOUNCE_MS = 300

/**
 * Validate a cron expression through the scheduler's own parser, debounced so
 * typing does not spam IPC. The request token drops stale responses, and the
 * returned expression lets the form treat a changed value as pending until its
 * own response arrives.
 */
export function useCronPreview(cron: string): CronPreview {
  const [preview, setPreview] = useState<CronPreview>({ cron: '', state: { kind: 'idle' } })
  const tokenRef = useRef(0)

  useEffect(() => {
    const token = ++tokenRef.current
    const expression = cron.trim()
    // State changes ride on timers so the effect body stays setState-free;
    // the debounce delays the scheduler request, not the pending marker.
    const timers: ReturnType<typeof setTimeout>[] = []
    timers.push(
      setTimeout(() => {
        if (token !== tokenRef.current) return
        setPreview({
          cron: expression,
          state: expression ? { kind: 'pending' } : { kind: 'invalid' }
        })
        if (!expression) return
        timers.push(
          setTimeout(() => {
            if (token !== tokenRef.current) return
            window.api
              .nextScheduleRun(expression)
              .then((nextAt) => {
                if (token !== tokenRef.current) return
                setPreview({
                  cron: expression,
                  state: nextAt === null ? { kind: 'invalid' } : { kind: 'valid', nextAt }
                })
              })
              .catch(() => {
                if (token !== tokenRef.current) return
                setPreview({ cron: expression, state: { kind: 'error' } })
              })
          }, PREVIEW_DEBOUNCE_MS)
        )
      })
    )
    return () => {
      for (const timer of timers) clearTimeout(timer)
    }
  }, [cron])

  return preview
}

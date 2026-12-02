import { useEffect, useState } from 'react'

/** The last count read, tagged with the session it belongs to. */
interface InboxCount {
  sessionID?: string
  count: number
}

/** Poll how many messages a session has queued but not delivered yet. */
export function useInbox(sessionID: string | undefined, interval = 5000): number {
  const [latest, setLatest] = useState<InboxCount>({ count: 0 })

  useEffect(() => {
    if (!sessionID) return
    let cancelled = false
    const read = async (): Promise<void> => {
      try {
        const count = await window.api.inbox(sessionID)
        if (!cancelled) setLatest({ sessionID, count })
      } catch {
        // Keep the last count; the next tick may succeed.
      }
    }
    void read()
    const timer = setInterval(() => void read(), interval)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [sessionID, interval])

  if (!sessionID || latest.sessionID !== sessionID) return 0
  return latest.count
}

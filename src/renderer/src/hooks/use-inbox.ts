import { useEffect, useState } from 'react'

/** Poll how many messages a session has queued but not delivered yet. */
export function useInbox(sessionID: string | undefined, interval = 5000): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!sessionID) {
      setCount(0)
      return
    }
    let cancelled = false
    const read = async (): Promise<void> => {
      try {
        const next = await window.api.inbox(sessionID)
        if (!cancelled) setCount(next)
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

  return count
}

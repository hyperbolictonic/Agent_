import { useEffect, useState } from 'react'

/**
 * Report `true` only after the open transition has run for `delay` ms.
 *
 * A panel that animates open can keep its contents unmounted until it is at
 * full height, then drop them as soon as it starts to close, so a closed panel
 * costs nothing. The close resets on the next tick, which lets a reopen animate
 * from scratch.
 */
export function useMountedAfter(open: boolean, delay: number): boolean {
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setSettled(open), open ? delay : 0)
    return () => clearTimeout(timer)
  }, [open, delay])

  return open && settled
}

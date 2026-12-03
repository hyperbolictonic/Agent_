import { useEffect, useState } from 'react'

/**
 * Re-render when the app's colour mode class toggles on `<html>`, so colours
 * read from CSS tokens (the terminal theme, palette previews) stay in step with
 * light/dark switching.
 * @primitive One colour-mode subscription; surfaces call it before reading tokens.
 */
export function useColourModeTick(): number {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const observer = new MutationObserver(() => setTick((value) => value + 1))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return tick
}

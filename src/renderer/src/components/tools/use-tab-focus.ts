import { useEffect, useRef, type RefObject } from 'react'

/** Focus the active tab only when a close asked the strip to take focus. */
export function useTabFocus(
  activeID: string | null,
  focusRequest: number,
  tabRefs: RefObject<Map<string, HTMLDivElement>>
): void {
  const handled = useRef(0)

  useEffect(() => {
    if (focusRequest === handled.current) return
    handled.current = focusRequest
    if (!activeID) return
    const element = tabRefs.current.get(activeID)
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeID, focusRequest, tabRefs])
}

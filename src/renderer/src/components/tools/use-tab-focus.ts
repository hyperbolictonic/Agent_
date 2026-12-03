import { useEffect, useRef, type RefObject } from 'react'

/** Keep the selected tab visible; only focus it when a close asked for focus. */
export function useTabFocus(
  activeID: string | null,
  focusRequest: number,
  viewportWidth: number,
  tabRefs: RefObject<Map<string, HTMLDivElement>>
): void {
  const handled = useRef(0)

  useEffect(() => {
    const shouldFocus = focusRequest !== handled.current
    if (shouldFocus) handled.current = focusRequest
    if (!activeID) return
    const element = tabRefs.current.get(activeID)
    if (!element) return
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (shouldFocus) element.focus({ preventScroll: true })
  }, [activeID, focusRequest, viewportWidth, tabRefs])
}

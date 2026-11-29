import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Track which item in a collection is open in a detail panel, and hand focus
 * back to the list control that opened it when the detail closes.
 */
export function usePanelFlow<T>(
  items: T[],
  getID: (item: T) => string
): {
  selected: T | null
  open: (item: T, focusID?: string) => void
  back: (focusID?: string) => void
} {
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const restoreFocusID = useRef<string | null>(null)
  const selected = items.find((item) => getID(item) === selectedID) ?? null

  useLayoutEffect(() => {
    if (selected || !restoreFocusID.current) return
    const target = document.getElementById(restoreFocusID.current)
    restoreFocusID.current = null
    target?.focus()
  }, [selected])

  return {
    selected,
    open: (item, focusID) => {
      restoreFocusID.current = focusID ?? null
      setSelectedID(getID(item))
    },
    back: (focusID) => {
      restoreFocusID.current = focusID ?? null
      setSelectedID(null)
    }
  }
}

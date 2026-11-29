import { useState } from 'react'

/**
 * Track which item in a collection is open in a detail panel.
 * The list is the default; one item opens at a time.
 */
export function usePanelFlow<T>(
  items: T[],
  getID: (item: T) => string
): {
  selected: T | null
  open: (item: T) => void
  back: () => void
} {
  const [selectedID, setSelectedID] = useState<string | null>(null)
  return {
    selected: items.find((item) => getID(item) === selectedID) ?? null,
    open: (item) => setSelectedID(getID(item)),
    back: () => setSelectedID(null)
  }
}

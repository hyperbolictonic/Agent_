import { useRef, useState, type RefObject } from 'react'

/** Where the inline editor sits over its tab, in strip coordinates. */
export interface RenameBox {
  left: number
  top: number
  width: number
}

/** The inline rename state handed to the editor component. */
export interface TabRename {
  editingID: string | null
  box: RenameBox | null
  draft: string
  change: (value: string) => void
  start: (id: string, title: string) => void
  commit: (id: string, refocus: boolean) => void
  cancel: (id: string) => void
}

/** Inline rename state; the editor renders outside the tablist using `box`. */
export function useTabRename(
  tabRefs: RefObject<Map<string, HTMLDivElement>>,
  content: RefObject<HTMLDivElement | null>,
  onRename: (id: string, title: string) => void
): TabRename {
  const [editingID, setEditingID] = useState<string | null>(null)
  const [box, setBox] = useState<RenameBox | null>(null)
  const [draft, setDraft] = useState('')
  const editingRef = useRef<string | null>(null)
  const draftRef = useRef('')
  const originalRef = useRef('')

  const start = (id: string, title: string): void => {
    if (editingRef.current) return
    const tab = tabRefs.current.get(id)
    const pane = content.current
    if (!tab || !pane) return
    const tabRect = tab.getBoundingClientRect()
    const paneRect = pane.getBoundingClientRect()
    editingRef.current = id
    draftRef.current = title
    originalRef.current = title
    setDraft(title)
    setBox({
      left: tabRect.left - paneRect.left,
      top: tabRect.top - paneRect.top,
      width: tabRect.width
    })
    setEditingID(id)
  }

  const change = (value: string): void => {
    draftRef.current = value
    setDraft(value)
  }

  const stopEditing = (): void => {
    editingRef.current = null
    setEditingID(null)
    setBox(null)
  }

  const commit = (id: string, refocus: boolean): void => {
    if (editingRef.current !== id) return
    stopEditing()
    const title = draftRef.current.trim()
    // An empty name keeps the previous one; the strip never invented a title.
    if (title && title !== originalRef.current) onRename(id, title)
    if (refocus)
      requestAnimationFrame(() => tabRefs.current.get(id)?.focus({ preventScroll: true }))
  }

  const cancel = (id: string): void => {
    if (editingRef.current !== id) return
    stopEditing()
    requestAnimationFrame(() => tabRefs.current.get(id)?.focus({ preventScroll: true }))
  }

  return { editingID, box, draft, change, start, commit, cancel }
}

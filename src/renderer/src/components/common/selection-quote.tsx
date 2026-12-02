import { MessageSquareQuoteIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAppStore } from '@/stores/app-store'

interface Anchor {
  left: number
  top: number
}

/**
 * Quote selected text from anywhere inside the wrapper into the composer: the
 * transcript and the file viewer both use it, so a passage can be quoted without
 * copying it by hand.
 * @primitive Floating Quote action for a text selection.
 */
export function SelectionQuote({
  name,
  children
}: {
  name: string
  children: ReactNode
}): React.JSX.Element {
  const sessionID = useAppStore((state) => state.activeSessionID)
  const quoteReply = useAppStore((state) => state.quoteReply)
  const container = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<Anchor | null>(null)

  const update = useCallback(() => {
    const element = container.current
    if (!element) return
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      setAnchor(null)
      return
    }
    const range = selection.getRangeAt(0)
    if (!element.contains(range.commonAncestorContainer)) {
      setAnchor(null)
      return
    }
    const rect = range.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) {
      setAnchor(null)
      return
    }
    const centre = rect.left + rect.width / 2
    setAnchor({
      left: Math.min(Math.max(centre, 64), window.innerWidth - 64),
      top: Math.min(Math.max(rect.top, 40), window.innerHeight - 16)
    })
  }, [])

  useEffect(() => {
    const clear = (event: Event): void => {
      if (event.target instanceof Element && event.target.closest('[data-selection-quote]')) return
      setAnchor(null)
    }
    document.addEventListener('selectionchange', update)
    document.addEventListener('mousedown', clear)
    window.addEventListener('resize', clear)
    return () => {
      document.removeEventListener('selectionchange', update)
      document.removeEventListener('mousedown', clear)
      window.removeEventListener('resize', clear)
    }
  }, [update])

  const quote = (): void => {
    const text = window.getSelection()?.toString().trim()
    if (!sessionID || !text) return
    quoteReply({ sessionID, turnID: 'selection', name, text, source: 'selection' })
    setAnchor(null)
    window.getSelection()?.removeAllRanges()
    document.querySelector<HTMLTextAreaElement>('[data-slot="composer-input"]')?.focus()
  }

  return (
    <div
      ref={container}
      data-slot="selection-quote"
      className="contents"
      onMouseUp={update}
      onKeyUp={update}
    >
      {children}
      {anchor ? (
        <button
          type="button"
          data-selection-quote
          onMouseDown={(event) => event.preventDefault()}
          onClick={quote}
          style={{ left: anchor.left, top: anchor.top }}
          className="fixed z-50 flex -translate-x-1/2 -translate-y-[calc(100%+8px)] items-center gap-1 rounded-md border border-border bg-popover px-2 py-1 text-xs text-foreground shadow-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <MessageSquareQuoteIcon className="size-3.5" />
          Quote
        </button>
      ) : null}
    </div>
  )
}

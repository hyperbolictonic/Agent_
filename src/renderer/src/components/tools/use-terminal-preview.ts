import { useEffect, useRef, useState } from 'react'

/** Where a preview should sit: the hovered strip item. */
export interface PreviewAnchor {
  left: number
  bottom: number
}

/** The hovered strip item and its preview text. */
export interface TerminalPreviewData {
  target: { id: string; title: string; anchor: PreviewAnchor } | null
  text: string
}

/** Show a short scrollback preview while the pointer rests on a tab or group chip. */
export function useTerminalPreview(): {
  preview: TerminalPreviewData
  handlers: {
    onPointerOver: (event: React.PointerEvent) => void
    onPointerLeave: () => void
    onPointerDown: () => void
    onWheel: () => void
  }
} {
  const [target, setTarget] = useState<TerminalPreviewData['target']>(null)
  const [text, setText] = useState('')
  const targetRef = useRef<string | null>(null)

  const clear = (): void => {
    targetRef.current = null
    setTarget(null)
    setText('')
  }

  useEffect(() => {
    if (!target) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void window.api
        .previewTerminal(target.id)
        .then((next) => {
          if (!cancelled) setText(next)
        })
        .catch(() => undefined)
    }, 420)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [target])

  return {
    preview: { target, text },
    handlers: {
      onPointerOver: (event) => {
        const element = (event.target as HTMLElement).closest<HTMLElement>('[data-preview-id]')
        const id = element?.dataset.previewId
        if (!element || !id) {
          if (targetRef.current) clear()
          return
        }
        if (targetRef.current === id) return
        const box = element.getBoundingClientRect()
        targetRef.current = id
        setText('')
        setTarget({
          id,
          title: element.dataset.previewTitle ?? '',
          anchor: { left: box.left, bottom: box.bottom }
        })
      },
      onPointerLeave: clear,
      onPointerDown: clear,
      onWheel: clear
    }
  }
}

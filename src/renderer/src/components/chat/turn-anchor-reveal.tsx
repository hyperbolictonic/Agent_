import { useEffect, useRef } from 'react'
import { useMessageScroller } from '@/components/ui/message-scroller'
import type { TurnAnchorTarget } from './use-turn-anchor'

/** Frames a freshly switched transcript gets to render its anchor turn. */
const ATTEMPTS = 12
/** How long the revealed turn stays washed before the wash fades. */
const LIT_MS = 1200
/** Kept in step with the fade in `main.css`, after which the mark is dropped. */
const FADE_MS = 320
/** The wash lives in `main.css`; this attribute is what it keys off. */
const ATTR = 'data-turn-anchor'

/** The committed turn element with this id, if the transcript has it. */
function turnElement(turnID: string): HTMLElement | null {
  const scroller = document.querySelector('[data-slot="message-scroller"]')
  return scroller?.querySelector<HTMLElement>(`[data-turn-id="${CSS.escape(turnID)}"]`) ?? null
}

/** Put a turn near the top of its scroller without moving the document. */
function placeAtTop(element: HTMLElement): void {
  const viewport = element.closest<HTMLElement>('[data-slot="message-scroller-viewport"]')
  if (!viewport) return
  const offset = element.getBoundingClientRect().top - viewport.getBoundingClientRect().top
  viewport.scrollTop += offset - 8
}

/**
 * What the wash paints. A grouped reply's absorbed turns are marked by
 * zero-height spans so the scroll can land between them; painting one of those
 * would show nothing, so the wash goes on the message item holding them.
 */
function washTarget(element: HTMLElement): HTMLElement {
  if (element.clientHeight > 0) return element
  return element.closest<HTMLElement>('[data-slot="message-scroller-item"]') ?? element
}

/**
 * When to use: reveal the turn that spawned a thread, from inside the message
 * scroller. Scrolling through the scroller's own `scrollToMessage` takes it out
 * of follow-the-end mode, so later streaming does not pull the view away from
 * the anchored turn. Renders nothing; the wash itself is in `main.css`.
 */
export function TurnAnchorReveal({ anchor }: { anchor: TurnAnchorTarget | null }): null {
  const { scrollToMessage } = useMessageScroller()
  const started = useRef<TurnAnchorTarget | null>(null)
  const lit = useRef<HTMLElement | null>(null)
  const litTimer = useRef<number | null>(null)
  const fadeTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (litTimer.current !== null) window.clearTimeout(litTimer.current)
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current)
      lit.current?.removeAttribute(ATTR)
      lit.current = null
    }
  }, [])

  useEffect(() => {
    if (!anchor || started.current === anchor) return
    started.current = anchor

    // The transcript is committed here, so a missing turn id is a transcript
    // that really does not name the thread; say so instead of claiming a jump.
    if (anchor.turnID === null) {
      anchor.settle(false)
      return
    }
    const turnID = anchor.turnID

    const wash = (element: HTMLElement): void => {
      // A second reveal inside the first one's window would otherwise be faded by
      // the previous timers, which still address the node they lit.
      if (litTimer.current !== null) window.clearTimeout(litTimer.current)
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current)
      lit.current?.removeAttribute(ATTR)
      const target = washTarget(element)
      lit.current = target
      target.setAttribute(ATTR, 'true')
      litTimer.current = window.setTimeout(() => {
        target.setAttribute(ATTR, 'false')
        fadeTimer.current = window.setTimeout(() => target.removeAttribute(ATTR), FADE_MS)
      }, LIT_MS)
    }

    let attempts = 0
    let frame = 0
    const attempt = (): void => {
      const element = turnElement(turnID)
      if (element && scrollToMessage(turnID, { align: 'start', behavior: 'auto' })) {
        wash(element)
        anchor.settle(true)
        return
      }
      if (element) {
        // Rendered but the scroller would not take it; place it by hand.
        placeAtTop(element)
        wash(element)
        anchor.settle(true)
        return
      }
      attempts += 1
      if (attempts >= ATTEMPTS) {
        anchor.settle(false)
        return
      }
      frame = window.requestAnimationFrame(attempt)
    }

    frame = window.requestAnimationFrame(attempt)
    return () => window.cancelAnimationFrame(frame)
  }, [anchor, scrollToMessage])

  return null
}

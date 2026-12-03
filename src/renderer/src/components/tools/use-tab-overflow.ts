import { useEffect, useState, type RefObject } from 'react'

/** Which edges of the strip still have hidden tabs. */
export interface TabOverflow {
  left: boolean
  right: boolean
}

/** Vertical wheel scrolls the strip sideways while it can still move. */
export function useTabWheel(viewport: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const onWheel = (event: WheelEvent): void => {
      const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX
      if (delta === 0) return
      const before = element.scrollLeft
      element.scrollLeft = before + delta
      if (element.scrollLeft !== before) event.preventDefault()
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [viewport])
}

/** Whether the strip can scroll further in each direction. */
export function useTabOverflow(
  viewport: RefObject<HTMLDivElement | null>,
  content: RefObject<HTMLDivElement | null>,
  tabCount: number
): { overflow: TabOverflow; nudge: (direction: -1 | 1) => void; width: number } {
  const [overflow, setOverflow] = useState<TabOverflow>({ left: false, right: false })
  const [width, setWidth] = useState(0)

  // Watch both the viewport and the content so a rename can update this.
  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = (): void => {
      const next = element.clientWidth
      setWidth((current) => (current === next ? current : next))
      const left = element.scrollLeft > 1
      const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
      setOverflow((current) =>
        current.left === left && current.right === right ? current : { left, right }
      )
    }
    element.addEventListener('scroll', measure, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    if (content.current) observer.observe(content.current)
    return () => {
      element.removeEventListener('scroll', measure)
      observer.disconnect()
    }
  }, [viewport, content, tabCount])

  const nudge = (direction: -1 | 1): void => {
    const element = viewport.current
    if (!element) return
    element.scrollBy({
      left: direction * Math.max(120, element.clientWidth * 0.6),
      behavior: 'smooth'
    })
  }

  return { overflow, nudge, width }
}

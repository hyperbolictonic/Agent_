import { useLayoutEffect, useRef, useState } from 'react'

/** Below this width the panes stack; above it they form the wide grids. */
const WIDE_AT = 600

/** The grid template for 1–4 panes at a measured width. */
export function paneGridClass(count: number, width: number): string {
  if (count <= 1) return 'grid-cols-1 auto-rows-[minmax(0,1fr)]'
  if (count === 2) {
    return width >= WIDE_AT
      ? 'grid-cols-2 auto-rows-[minmax(120px,1fr)]'
      : 'grid-cols-1 auto-rows-[minmax(120px,1fr)]'
  }
  if (count === 3) {
    return width >= WIDE_AT
      ? 'grid-cols-[3fr_2fr] auto-rows-[minmax(120px,1fr)]'
      : 'grid-cols-1 auto-rows-[minmax(120px,1fr)]'
  }
  return width >= WIDE_AT
    ? 'grid-cols-2 auto-rows-[minmax(120px,1fr)]'
    : 'grid-cols-1 auto-rows-[minmax(120px,1fr)]'
}

/** The first pane of a wide three-pane layout owns both left rows. */
export function paneSpanClass(index: number, count: number, width: number): string {
  return count === 3 && width >= WIDE_AT && index === 0 ? 'row-span-2' : ''
}

/** Measure the pane container so the grid responds to the tools column, not the window. */
export function usePaneGrid(count: number): {
  ref: React.RefObject<HTMLDivElement | null>
  width: number
  className: string
} {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = (): void => {
      const next = element.clientWidth
      setWidth((current) => (current === next ? current : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, width, className: paneGridClass(count, width) }
}

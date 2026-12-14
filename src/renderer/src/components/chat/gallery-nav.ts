/** An index moved by `delta` and kept inside the list. Never wraps: the first
 * image stays first, the last stays last. */
export function stepIndex(index: number, delta: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(Math.max(index + delta, 0), total - 1)
}

/**
 * Where one viewer key moves the selection, or null when the key belongs to
 * something else. Home and End jump to the ends; arrows step without wrapping.
 */
export function viewerIndex(key: string, index: number, total: number): number | null {
  switch (key) {
    case 'ArrowLeft':
      return stepIndex(index, -1, total)
    case 'ArrowRight':
      return stepIndex(index, 1, total)
    case 'Home':
      return total > 0 ? 0 : null
    case 'End':
      return total > 0 ? total - 1 : null
    default:
      return null
  }
}

/** What a wheel gesture offers a horizontal strip, in scroll pixels. */
export interface WheelScroll {
  deltaX: number
  deltaY: number
  scrollLeft: number
  scrollWidth: number
  clientWidth: number
}

/**
 * The horizontal distance a wheel gesture scrolls a strip by, or null when the
 * gesture is not ours to translate: a gesture that already goes sideways, a
 * strip with nothing to scroll, and either end of the strip all leave the event
 * alone so the page keeps its own scrolling.
 */
export function wheelScroll({
  deltaX,
  deltaY,
  scrollLeft,
  scrollWidth,
  clientWidth
}: WheelScroll): number | null {
  if (deltaX !== 0 || deltaY === 0) return null
  const max = scrollWidth - clientWidth
  if (max <= 0) return null
  if (deltaY > 0 && scrollLeft >= max - 1) return null
  if (deltaY < 0 && scrollLeft <= 1) return null
  return deltaY
}

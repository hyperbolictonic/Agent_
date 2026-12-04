/** The smallest zoom the PDF toolbar allows, in percent. */
export const MIN_ZOOM_PERCENT = 25
/** The largest zoom the PDF toolbar allows, in percent. */
export const MAX_ZOOM_PERCENT = 400
/** Each zoom button moves the scale by this many percentage points. */
export const ZOOM_STEP_PERCENT = 10
/** Padding around the page inside the PDF page area (`p-4`), both sides. */
export const PAGE_AREA_PADDING_PX = 32
/** Backing-store pixel cap; past this a canvas costs too much memory. */
export const MAX_CANVAS_PIXELS = 32_000_000
/** Backing-store side cap; Chromium refuses canvases wider or taller than this. */
export const MAX_CANVAS_DIMENSION = 32_767

/** Clamp an explicit zoom to the toolbar's range, rounded for display. */
export function clampZoomPercent(percent: number): number {
  if (!Number.isFinite(percent)) return MIN_ZOOM_PERCENT
  return Math.min(MAX_ZOOM_PERCENT, Math.max(MIN_ZOOM_PERCENT, Math.round(percent)))
}

/** One zoom-button step from an explicit scale, bounded to the range. */
export function stepZoomPercent(percent: number, direction: 1 | -1): number {
  return clampZoomPercent(percent + direction * ZOOM_STEP_PERCENT)
}

/** The scale that fits one page across the available width, padding included. */
export function fitScale(areaWidth: number, pageWidth: number): number {
  if (pageWidth <= 0 || areaWidth <= 0) return 1
  return Math.max(0.01, (areaWidth - PAGE_AREA_PADDING_PX) / pageWidth)
}

/** Backing-store pixel size for a page at this scale and device pixel ratio. */
export function backingSize(
  scale: number,
  dpr: number,
  width: number,
  height: number
): { width: number; height: number } {
  return { width: Math.ceil(width * scale * dpr), height: Math.ceil(height * scale * dpr) }
}

/** True when a canvas backing store at these pixel sizes cannot render safely. */
export function canvasTooLarge(width: number, height: number): boolean {
  return (
    width > MAX_CANVAS_DIMENSION ||
    height > MAX_CANVAS_DIMENSION ||
    width * height > MAX_CANVAS_PIXELS
  )
}

/** The page a navigation key asks for, or null when the key is not a page key. */
export function pageTarget(key: string, page: number, pageCount: number): number | null {
  if (pageCount <= 0) return null
  const last = pageCount
  if (key === 'PageUp' || key === 'ArrowLeft' || key === 'ArrowUp') return Math.max(1, page - 1)
  if (key === 'PageDown' || key === 'ArrowRight' || key === 'ArrowDown')
    return Math.min(last, page + 1)
  if (key === 'Home') return 1
  if (key === 'End') return last
  return null
}

import { describe, expect, it } from 'vitest'
import {
  MAX_CANVAS_DIMENSION,
  MAX_CANVAS_PIXELS,
  PAGE_AREA_PADDING_PX,
  backingSize,
  canvasTooLarge,
  clampZoomPercent,
  fitScale,
  pageTarget,
  stepZoomPercent
} from './pdf-scale'

describe('clampZoomPercent', () => {
  it('keeps the zoom inside the toolbar range', () => {
    expect(clampZoomPercent(100)).toBe(100)
    expect(clampZoomPercent(5)).toBe(25)
    expect(clampZoomPercent(1000)).toBe(400)
    expect(clampZoomPercent(87.4)).toBe(87)
  })

  it('treats an unusable number as the minimum', () => {
    expect(clampZoomPercent(Number.NaN)).toBe(25)
    expect(clampZoomPercent(Number.POSITIVE_INFINITY)).toBe(25)
  })
})

describe('stepZoomPercent', () => {
  it('moves by ten percentage points and stops at the bounds', () => {
    expect(stepZoomPercent(95, 1)).toBe(105)
    expect(stepZoomPercent(395, 1)).toBe(400)
    expect(stepZoomPercent(400, 1)).toBe(400)
    expect(stepZoomPercent(30, -1)).toBe(25)
    expect(stepZoomPercent(25, -1)).toBe(25)
  })
})

describe('fitScale', () => {
  it('fits the page between the page-area padding', () => {
    expect(fitScale(632, 600)).toBeCloseTo(1, 5)
    expect(fitScale(PAGE_AREA_PADDING_PX, 600)).toBeCloseTo(0.01, 5)
  })

  it('stays positive and sane when nothing is measured yet', () => {
    expect(fitScale(0, 600)).toBe(1)
    expect(fitScale(800, 0)).toBe(1)
  })
})

describe('pageTarget', () => {
  it('maps the page keys and clamps to the document', () => {
    expect(pageTarget('PageDown', 3, 10)).toBe(4)
    expect(pageTarget('ArrowLeft', 3, 10)).toBe(2)
    expect(pageTarget('ArrowUp', 1, 10)).toBe(1)
    expect(pageTarget('Home', 7, 10)).toBe(1)
    expect(pageTarget('End', 7, 10)).toBe(10)
  })

  it('ignores every other key and an unknown document', () => {
    expect(pageTarget('a', 3, 10)).toBeNull()
    expect(pageTarget('PageDown', 3, 0)).toBeNull()
  })
})

describe('backingSize and canvasTooLarge', () => {
  it('rounds the backing store up to whole pixels', () => {
    expect(backingSize(1.5, 2, 100.2, 50.2)).toEqual({ width: 301, height: 151 })
  })

  it('accepts a normal page and refuses an oversized one', () => {
    expect(canvasTooLarge(3000, 4000)).toBe(false)
    expect(canvasTooLarge(MAX_CANVAS_DIMENSION + 1, 10)).toBe(true)
    expect(canvasTooLarge(10, MAX_CANVAS_DIMENSION + 1)).toBe(true)
    expect(canvasTooLarge(MAX_CANVAS_PIXELS, 1)).toBe(true)
    expect(canvasTooLarge(4000, 8000)).toBe(false)
  })
})

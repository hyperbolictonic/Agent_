import { describe, expect, it } from 'vitest'
import { stepIndex, viewerIndex, wheelScroll } from './gallery-nav'

describe('stepIndex', () => {
  it('moves by one inside the list', () => {
    expect(stepIndex(1, 1, 3)).toBe(2)
    expect(stepIndex(1, -1, 3)).toBe(0)
  })

  it('stops at the ends instead of wrapping', () => {
    expect(stepIndex(0, -1, 3)).toBe(0)
    expect(stepIndex(2, 1, 3)).toBe(2)
  })

  it('has nowhere to go in an empty list', () => {
    expect(stepIndex(0, 1, 0)).toBe(0)
  })
})

describe('viewerIndex', () => {
  it('steps with the arrows and jumps with Home and End', () => {
    expect(viewerIndex('ArrowRight', 0, 4)).toBe(1)
    expect(viewerIndex('ArrowLeft', 2, 4)).toBe(1)
    expect(viewerIndex('Home', 2, 4)).toBe(0)
    expect(viewerIndex('End', 1, 4)).toBe(3)
  })

  it('does not wrap at the ends', () => {
    expect(viewerIndex('ArrowLeft', 0, 4)).toBe(0)
    expect(viewerIndex('ArrowRight', 3, 4)).toBe(3)
  })

  it('leaves every other key alone', () => {
    expect(viewerIndex('Enter', 1, 4)).toBeNull()
    expect(viewerIndex('Escape', 1, 4)).toBeNull()
  })

  it('has no target in an empty list', () => {
    expect(viewerIndex('Home', 0, 0)).toBeNull()
    expect(viewerIndex('End', 0, 0)).toBeNull()
  })
})

describe('wheelScroll', () => {
  const strip = { deltaX: 0, deltaY: 40, scrollLeft: 100, scrollWidth: 600, clientWidth: 200 }

  it('turns a vertical wheel into horizontal scrolling', () => {
    expect(wheelScroll(strip)).toBe(40)
    expect(wheelScroll({ ...strip, deltaY: -40 })).toBe(-40)
  })

  it('leaves a sideways gesture to the browser', () => {
    expect(wheelScroll({ ...strip, deltaX: 12 })).toBeNull()
    expect(wheelScroll({ ...strip, deltaY: 0 })).toBeNull()
  })

  it('leaves the gesture alone at either end', () => {
    expect(wheelScroll({ ...strip, scrollLeft: 400 })).toBeNull()
    expect(wheelScroll({ ...strip, scrollLeft: 0, deltaY: -40 })).toBeNull()
  })

  it('leaves the gesture alone when there is nothing to scroll', () => {
    expect(wheelScroll({ ...strip, scrollWidth: 200 })).toBeNull()
  })
})

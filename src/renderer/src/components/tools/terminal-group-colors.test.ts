import { describe, expect, it } from 'vitest'
import {
  GROUP_CHIP_TINT,
  GROUP_COLOR_DOT,
  GROUP_PANE_FRAME,
  GROUP_TAB_TINT,
  groupColorStyle,
  groupColorValue
} from './terminal-group-colors'

describe('group colours', () => {
  it('keeps legacy chart tokens rendering through their CSS variables', () => {
    expect(groupColorValue('chart-1')).toBe('var(--chart-1)')
    expect(groupColorValue('chart-2')).toBe('var(--chart-2)')
    expect(groupColorValue('chart-3')).toBe('var(--chart-3)')
    expect(groupColorValue('chart-5')).toBe('var(--chart-5)')
  })

  it('resolves new hex picks, normalising their case', () => {
    expect(groupColorValue('#ff8800')).toBe('#ff8800')
    expect(groupColorValue('#FF8800')).toBe('#ff8800')
    expect(groupColorValue('#fff')).toBe('#fff')
    expect(groupColorValue('#11223344')).toBe('#11223344')
  })

  it('keeps other valid CSS colours so saved values still render', () => {
    expect(groupColorValue('rgb(255, 136, 0)')).toBe('rgb(255, 136, 0)')
    expect(groupColorValue('oklch(0.7 0.1 200)')).toBe('oklch(0.7 0.1 200)')
  })

  it('falls back neutrally on empty or unknown saved values', () => {
    expect(groupColorValue('')).toBe('var(--border)')
    expect(groupColorValue('not-a-color')).toBe('var(--border)')
    expect(groupColorValue('var(--evil)')).toBe('var(--border)')
    expect(groupColorValue('#12')).toBe('var(--border)')
    expect(groupColorValue('url(https://evil.test/x)')).toBe('var(--border)')
  })

  it('tints chip, tabs and panes from --group-color with static classes', () => {
    expect(groupColorStyle('chart-2')).toEqual({ '--group-color': 'var(--chart-2)' })
    expect(groupColorStyle('#aabbcc')).toEqual({ '--group-color': '#aabbcc' })
    expect(GROUP_TAB_TINT.idle).toBe('group-tint-tab-idle')
    expect(GROUP_TAB_TINT.active).toBe('group-tint-tab-active')
    expect(GROUP_CHIP_TINT).toBe('group-tint-chip')
    expect(GROUP_PANE_FRAME.idle).toBe('group-tint-pane')
    expect(GROUP_PANE_FRAME.focused).toBe('group-tint-pane-focus')
    expect(GROUP_COLOR_DOT).toBe('bg-(--group-color)')
  })
})

import type { CSSProperties } from 'react'

/** The chart-token values saved by earlier layouts, still rendering without migration. */
const LEGACY_GROUP_COLORS: Record<string, string> = {
  'chart-1': 'var(--chart-1)',
  'chart-2': 'var(--chart-2)',
  'chart-3': 'var(--chart-3)',
  'chart-5': 'var(--chart-5)'
}

/** The neutral fallback for an empty or invalid stored colour. */
const FALLBACK_COLOR = 'var(--border)'

/** Hex and functional colour syntaxes CSS can resolve for a custom property. */
const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const FUNCTION_COLOR = /^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([0-9a-z.%,\s/+-]+\)$/i

/** Keep a valid CSS colour, rejecting anything that could escape the property. */
function safeColor(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (HEX_COLOR.test(trimmed)) return trimmed.toLowerCase()
  if (typeof CSS !== 'undefined' && CSS.supports('color', trimmed)) return trimmed
  return FUNCTION_COLOR.test(trimmed) ? trimmed : null
}

/** Resolve a saved group colour to the CSS value behind `--group-color`. */
export function groupColorValue(color: string): string {
  const legacy = LEGACY_GROUP_COLORS[color]
  if (legacy) return legacy
  return safeColor(color) ?? FALLBACK_COLOR
}

/** The tint style for a group's chip, its child tabs and its panes. */
export function groupColorStyle(color: string): CSSProperties {
  return { '--group-color': groupColorValue(color) } as CSSProperties
}

/** The pale tint behind a group's child tabs; active is stronger than idle. */
export const GROUP_TAB_TINT = {
  active: 'group-tint-tab-active',
  idle: 'group-tint-tab-idle'
} as const

/** The collapsed chip's pale wash, so groups stay distinguishable at a glance. */
export const GROUP_CHIP_TINT = 'group-tint-chip'

/** The pane frame in a group grid; the focused pane takes the brighter edge and glow. */
export const GROUP_PANE_FRAME = {
  idle: 'group-tint-pane',
  focused: 'group-tint-pane-focus'
} as const

/** The chip's colour dot, showing the group colour without the tint. */
export const GROUP_COLOR_DOT = 'bg-(--group-color)'

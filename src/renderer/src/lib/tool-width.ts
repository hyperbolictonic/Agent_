/** The narrowest the tools column stays usable at. */
export const TOOL_WIDTH_MIN = 260
/** The widest the tools column can grow: enough room for a file viewer. */
export const TOOL_WIDTH_MAX = 820
/** Past this width the navigation column steps aside to give the tools room. */
export const TOOL_NAV_COLLAPSE_AT = 420
/** Initial tools width, and the value a double-click restores. */
export const TOOL_WIDTH_DEFAULT = 360

/** Round and clamp a tools width to the range the layout can survive. */
export function clampToolWidth(width: number): number {
  return Math.min(TOOL_WIDTH_MAX, Math.max(TOOL_WIDTH_MIN, Math.round(width)))
}

/**
 * The tools width when the navigation column opens again: a wide tools column
 * gives the space back so the chat never ends up squeezed between the two.
 */
export function toolWidthWithNav(width: number): number {
  return Math.min(clampToolWidth(width), TOOL_NAV_COLLAPSE_AT)
}

/** The narrowest the tools column stays usable at. */
export const TOOL_WIDTH_MIN = 260
/** The widest the tools column can grow before it crowds the chat. */
export const TOOL_WIDTH_MAX = 520
/** Initial tools width, and the value a double-click restores. */
export const TOOL_WIDTH_DEFAULT = 360

/** Round and clamp a tools width to the range the layout can survive. */
export function clampToolWidth(width: number): number {
  return Math.min(TOOL_WIDTH_MAX, Math.max(TOOL_WIDTH_MIN, Math.round(width)))
}

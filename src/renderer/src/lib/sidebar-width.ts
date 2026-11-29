/** The narrowest sidebar the session list and activity view stay usable at. */
export const SIDEBAR_WIDTH_MIN = 220
/** The widest the sidebar can grow before it crowds the chat panes. */
export const SIDEBAR_WIDTH_MAX = 480
/** Initial sidebar width, and the value a double-click restores. */
export const SIDEBAR_WIDTH_DEFAULT = 256

/** Round and clamp a sidebar width to the range the layout can survive. */
export function clampSidebarWidth(width: number): number {
  return Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, Math.round(width)))
}

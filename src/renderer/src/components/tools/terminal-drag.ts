/** The MIME type carrying a terminal-tab drag between strip items. */
export const TAB_DRAG_TYPE = 'application/x-agent-terminal-tabs'
/** The MIME type carrying a group-chip drag for strip reordering. */
export const GROUP_DRAG_TYPE = 'application/x-agent-terminal-group'

/** Read the group id from a chip drag. */
export function readGroupDrag(data: DataTransfer): string | null {
  return data.getData(GROUP_DRAG_TYPE) || null
}

/** Read the tab ids from a drag, falling back to the newline plain-text payload. */
export function readTabDrag(data: DataTransfer): string[] {
  const payload = data.getData(TAB_DRAG_TYPE) || data.getData('text/plain')
  if (!payload) return []
  try {
    const parsed: unknown = JSON.parse(payload)
    if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string')
  } catch {
    return payload.split('\n').filter(Boolean)
  }
  return []
}

/** The ids a tab drag carries: the whole selection when the tab is part of it. */
export function dragIDsFor(id: string, selection: string[]): string[] {
  return selection.includes(id) ? selection : [id]
}

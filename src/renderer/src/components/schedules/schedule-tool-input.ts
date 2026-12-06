import type { ToolSummary } from '../../../../shared/tool-types'

/** A parsed tool input: a plain JSON object, or a rejection the form explains. */
export type ToolInputParse = { ok: true; value: Record<string, unknown> } | { ok: false }

/**
 * When to use: read the tool-input textarea, treating blank as an empty object
 * and rejecting anything that is not a plain JSON object (arrays and null included).
 */
export function parseToolInput(text: string): ToolInputParse {
  if (text.trim() === '') return { ok: true, value: {} }
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false }
    return { ok: true, value: value as Record<string, unknown> }
  } catch {
    return { ok: false }
  }
}

/** When to use: turn a saved tool input back into textarea text, pretty-printed. */
export function toolInputText(input: unknown): string {
  if (input == null) return '{}'
  try {
    return JSON.stringify(input, null, 2)
  } catch {
    return '{}'
  }
}

/**
 * When to use: narrow the tool picker by category and a case-insensitive search
 * over each tool's name, id and tags.
 */
export function filterTools(tools: ToolSummary[], search: string, category: string): ToolSummary[] {
  const query = search.trim().toLowerCase()
  return tools.filter((tool) => {
    if (category !== '' && tool.category !== category) return false
    if (query === '') return true
    return `${tool.name} ${tool.id} ${tool.tags.join(' ')}`.toLowerCase().includes(query)
  })
}

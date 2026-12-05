import { label } from '../../../../shared/labels'
import { SEED_CATEGORIES } from '../../../../shared/tool-categories'
import type { ToolRuntime, ToolSummary } from '../../../../shared/tool-types'

/** The human label for a category id, or the id itself for an unseeded one. */
export function categoryLabel(id: string): string {
  return SEED_CATEGORIES.find((category) => category.id === id)?.label ?? id
}

/** Runtime short name, used in rows and the detail facts. */
export function runtimeLabel(runtime: ToolRuntime): string {
  return runtime === 'shell' ? label('toolbox.runtimeShell') : label('toolbox.runtimeNode')
}

/** Apply the archived toggle, the category match, and the free-text search. */
export function filterTools(
  tools: ToolSummary[],
  includeArchived: boolean,
  query: string,
  category: string
): ToolSummary[] {
  const needle = query.trim().toLowerCase()
  return tools.filter((tool) => {
    if (!includeArchived && tool.archivedAt !== null) return false
    if (category !== '' && tool.category !== category) return false
    if (needle === '') return true
    return [
      tool.name,
      tool.description,
      tool.category,
      categoryLabel(tool.category),
      ...tool.tags
    ].some((value) => value.toLowerCase().includes(needle))
  })
}

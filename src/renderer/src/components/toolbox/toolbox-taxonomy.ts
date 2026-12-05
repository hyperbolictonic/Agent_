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

/** One tag chip's value and how many shown tools carry it. */
export interface TagCount {
  tag: string
  count: number
}

/**
 * The most frequent tags across the summaries the list can show, busiest
 * first and alphabetical within a count. Archived tools only count when they
 * are visible, so a chip never filters to nothing.
 */
export function tagCounts(tools: ToolSummary[], includeArchived: boolean, limit = 8): TagCount[] {
  const counts = new Map<string, number>()
  for (const tool of tools) {
    if (!includeArchived && tool.archivedAt !== null) continue
    for (const tag of new Set(tool.tags)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }))
}

/**
 * Apply the archived toggle, the category match, the free-text search and the
 * tag chips. Tags are one facet: a tool matches if it carries any selected
 * tag, and still has to pass every other filter.
 */
export function filterTools(
  tools: ToolSummary[],
  includeArchived: boolean,
  query: string,
  category: string,
  tags: string[] = []
): ToolSummary[] {
  const needle = query.trim().toLowerCase()
  return tools.filter((tool) => {
    if (!includeArchived && tool.archivedAt !== null) return false
    if (category !== '' && tool.category !== category) return false
    if (tags.length > 0 && !tags.some((tag) => tool.tags.includes(tag))) return false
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

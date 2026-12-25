import type { Part, ToolPart } from '../../../../shared/types'
import { toolQuestions } from './question-tool'

/** One rendered item: a single part, or a run of tool calls folded into a drawer. */
export type PartGroup = { kind: 'part'; part: Part } | { kind: 'tools'; parts: ToolPart[] }

/**
 * A question card or a tool that produced images stays visible on its own
 * instead of folding into a run of tools.
 */
export function isStandaloneTool(part: ToolPart): boolean {
  if (part.images && part.images.length > 0) return true
  return part.name === 'question' && toolQuestions(part.input).length > 0
}

/**
 * Fold consecutive tool parts into one run so a batch of calls between two
 * reasoning blocks becomes a single drawer. Text, reasoning, standalone tools
 * and approvals break a run.
 */
export function groupToolRuns(parts: Part[]): PartGroup[] {
  const groups: PartGroup[] = []
  for (const part of parts) {
    if (part.type === 'tool' && !isStandaloneTool(part)) {
      const previous = groups[groups.length - 1]
      if (previous?.kind === 'tools') previous.parts.push(part)
      else groups.push({ kind: 'tools', parts: [part] })
      continue
    }
    groups.push({ kind: 'part', part })
  }
  return groups
}

/** Counts per tool name in first-seen order, e.g. "shell ×2, read". */
export function toolRunSummary(parts: ToolPart[]): string {
  const counts = new Map<string, number>()
  for (const part of parts) counts.set(part.name, (counts.get(part.name) ?? 0) + 1)
  return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(', ')
}

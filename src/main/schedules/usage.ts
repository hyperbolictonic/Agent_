import type { ScheduleRunUsage } from '../../shared/schedule-types'
import type { ChatTurn } from '../../shared/types'

/**
 * Sum one run's assistant-turn usage. Cost stays null unless at least one turn
 * reported it, so a provider that omits cost reads as unknown rather than free.
 * Cached tokens cover both cache reads and cache writes.
 */
export function sumUsage(turns: ChatTurn[]): ScheduleRunUsage | null {
  let cost: number | null = null
  let inputTokens = 0
  let outputTokens = 0
  let cachedTokens = 0
  for (const turn of turns) {
    if (turn.role !== 'assistant' || !turn.usage) continue
    if (turn.usage.cost != null) cost = (cost ?? 0) + turn.usage.cost
    inputTokens += turn.usage.input
    outputTokens += turn.usage.output
    cachedTokens += turn.usage.cacheRead + turn.usage.cacheWrite
  }
  if (cost === null && inputTokens === 0 && outputTokens === 0 && cachedTokens === 0) return null
  return { cost, inputTokens, outputTokens, cachedTokens }
}

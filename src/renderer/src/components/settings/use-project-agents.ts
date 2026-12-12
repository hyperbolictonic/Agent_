import { useState } from 'react'

import type { Bot } from '../../../../shared/types'
import { useAppStore } from '@/stores/app-store'

/** The agents a project form holds while it is open, and the bots behind them. */
export interface AgentDraft {
  /** Every agent the app knows, for the picker. */
  bots: Bot[]
  /** The chosen agents, in the order they were added. */
  applied: Bot[]
  ids: string[]
  add: (id: string) => void
  remove: (id: string) => void
  clear: () => void
}

/**
 * When to use: hold the agents a project form is editing. Both the create dialog
 * and the project editor need the same list, the same add/remove rules and the same
 * bot lookup, so the state lives here rather than in each form.
 */
export function useProjectAgents(initial: string[] = []): AgentDraft {
  const bots = useAppStore((state) => state.bots)
  const [ids, setIDs] = useState<string[]>(initial)
  const applied = ids.map((id) => bots.find((bot) => bot.id === id)).filter((bot): bot is Bot => Boolean(bot))

  return {
    bots,
    applied,
    ids,
    add: (id) => setIDs((current) => (current.includes(id) ? current : [...current, id])),
    remove: (id) => setIDs((current) => current.filter((item) => item !== id)),
    clear: () => setIDs([])
  }
}

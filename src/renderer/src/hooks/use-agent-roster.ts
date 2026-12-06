import type { AgentOption, Bot } from '../../../shared/types'
import { useAppStore } from '@/stores/app-store'

/**
 * When to use: read the agent roster in a picker that needs the app agents, the
 * OpenCode agents and the visibility toggle together.
 */
export function useAgentRoster(): {
  bots: Bot[]
  agents: AgentOption[]
  showOpenCodeAgents: boolean
} {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  return { bots, agents, showOpenCodeAgents }
}

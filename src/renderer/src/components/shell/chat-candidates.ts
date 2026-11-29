import type { AgentOption, Bot } from '../../../../shared/types'
import { agentIconFor } from '@/lib/agent-icons'
import { OPEN_CODE_COLOR } from '@/components/shell/agent-avatar'

/** One conversation candidate: an app agent or an OpenCode agent. */
export interface ChatCandidate {
  key: string
  kind: 'agent' | 'opencode'
  id: string
  name: string
  color: string
  src?: string
  background?: string | null
  badge?: string
}

/** Build picker candidates from app agents and OpenCode agents. */
export function chatCandidates(
  bots: Bot[],
  agents: AgentOption[],
  includeOpenCode = true
): ChatCandidate[] {
  return [
    ...bots.map((bot) => ({
      key: `agent:${bot.id}`,
      kind: 'agent' as const,
      id: bot.id,
      name: bot.name,
      color: bot.color,
      src: agentIconFor(bot.avatar),
      background: bot.avatarBackground
    })),
    ...(includeOpenCode
      ? agents.map((agent) => ({
          key: `opencode:${agent.id}`,
          kind: 'opencode' as const,
          id: agent.id,
          name: agent.name,
          color: OPEN_CODE_COLOR,
          badge: 'OC'
        }))
      : [])
  ]
}

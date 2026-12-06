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

/** One app agent as a picker candidate. */
export function botCandidate(bot: Bot): ChatCandidate {
  return {
    key: `agent:${bot.id}`,
    kind: 'agent',
    id: bot.id,
    name: bot.name,
    color: bot.color,
    src: agentIconFor(bot.avatar),
    background: bot.avatarBackground
  }
}

/** One OpenCode agent as a picker candidate. */
export function openCodeCandidate(agent: AgentOption): ChatCandidate {
  return {
    key: `opencode:${agent.id}`,
    kind: 'opencode',
    id: agent.id,
    name: agent.name,
    color: OPEN_CODE_COLOR,
    badge: 'OC'
  }
}

/** Build picker candidates from app agents and OpenCode agents. */
export function chatCandidates(
  bots: Bot[],
  agents: AgentOption[],
  includeOpenCode = true
): ChatCandidate[] {
  return [...bots.map(botCandidate), ...(includeOpenCode ? agents.map(openCodeCandidate) : [])]
}

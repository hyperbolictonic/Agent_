import { useState } from 'react'
import type { CreateChatInput } from '../../../../shared/chat-contracts'
import type { SpendMode } from '../../../../shared/spend'
import { OPEN_CODE_COLOR } from '@/components/shell/agent-avatar'
import { agentIconFor } from '@/lib/agent-icons'
import { useAppStore } from '@/stores/app-store'
import type { ChatCandidate } from './chat-participant-picker'

/** Draft state for the new-chat dialog: name, spend mode, and invitees. */
export function useChatDraft(): {
  name: string
  setName: (value: string) => void
  spendMode: SpendMode
  setSpendMode: (mode: SpendMode) => void
  candidates: ChatCandidate[]
  selected: Set<string>
  chosen: ChatCandidate[]
  toggle: (key: string) => void
  reset: () => void
  input: () => CreateChatInput | null
} {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const [name, setName] = useState('')
  const [spendMode, setSpendMode] = useState<SpendMode>('free')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const candidates: ChatCandidate[] = [
    ...bots.map((bot) => ({
      key: `agent:${bot.id}`,
      kind: 'agent' as const,
      id: bot.id,
      name: bot.name,
      color: bot.color,
      src: agentIconFor(bot.avatar),
      background: bot.avatarBackground
    })),
    ...agents.map((agent) => ({
      key: `opencode:${agent.id}`,
      kind: 'opencode' as const,
      id: agent.id,
      name: agent.name,
      color: OPEN_CODE_COLOR,
      badge: 'OC'
    }))
  ]
  const chosen = candidates.filter((candidate) => selected.has(candidate.key))

  const toggle = (key: string): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const reset = (): void => {
    setName('')
    setSelected(new Set())
    setSpendMode('free')
  }

  const input = (): CreateChatInput | null => {
    if (chosen.length === 0) return null
    return {
      name: name.trim() || undefined,
      spendMode,
      participants: chosen.map((candidate) => ({
        kind: candidate.kind,
        id: candidate.id,
        name: candidate.name
      }))
    }
  }

  return {
    name,
    setName,
    spendMode,
    setSpendMode,
    candidates,
    selected,
    chosen,
    toggle,
    reset,
    input
  }
}

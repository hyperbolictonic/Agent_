import { useState } from 'react'
import type { SpendMode } from '../../../../shared/spend'
import type { ChatCandidate } from './chat-participant-picker'
import { agentIconFor } from '@/lib/agent-icons'
import { OPEN_CODE_COLOR } from './agent-avatar'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'

/** The conversation roster: pick one or many, and one of your agents hosts it. */
export function useNewConversation(): {
  candidates: ChatCandidate[]
  selected: Set<string>
  paid: Set<string>
  hostKey: string | null
  canStart: boolean
  busy: boolean
  toggle: (key: string) => void
  togglePaid: (key: string) => void
  setHost: (key: string) => void
  reset: () => void
  submit: () => Promise<void>
} {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const createSession = useAppStore((state) => state.createSession)
  const createChat = useChatStore((state) => state.create)
  const openSession = useAppStore((state) => state.openSession)

  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [paid, setPaid] = useState<Set<string>>(new Set())
  const [pickedHost, setPickedHost] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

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
    ...(showOpenCodeAgents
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

  const defaultHostKey = bots.some((bot) => bot.id === activeBotID)
    ? `agent:${activeBotID}`
    : bots[0]
      ? `agent:${bots[0].id}`
      : null
  const initial = defaultHostKey ? new Set([defaultHostKey]) : new Set<string>()
  const selected = picked ?? initial
  const chosen = candidates.filter((candidate) => selected.has(candidate.key))
  const agentsInChat = chosen.filter((candidate) => candidate.kind === 'agent')
  const derivedHost =
    agentsInChat.find((candidate) => candidate.id === activeBotID) ?? agentsInChat[0] ?? null
  const host = agentsInChat.find((candidate) => candidate.key === pickedHost) ?? derivedHost

  const toggle = (key: string): void => {
    setPicked((current) => {
      const next = new Set(current ?? initial)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const togglePaid = (key: string): void => {
    setPaid((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const reset = (): void => {
    setPicked(null)
    setPaid(new Set())
    setPickedHost(null)
  }

  const submit = async (): Promise<void> => {
    if (!host || busy) return
    setBusy(true)
    try {
      const modeOf = (candidate: ChatCandidate): SpendMode =>
        paid.has(candidate.key) ? 'paid' : 'free'

      if (chosen.length === 1) {
        await createSession(host.id, undefined, { spendMode: modeOf(host) })
        reset()
        return
      }

      const created = await createChat({
        participants: [
          { kind: 'agent', id: host.id, name: host.name, spendMode: modeOf(host) },
          ...chosen
            .filter((candidate) => candidate.key !== host.key)
            .map((candidate) => ({
              kind: candidate.kind,
              id: candidate.id,
              name: candidate.name,
              spendMode: candidate.kind === 'agent' ? modeOf(candidate) : undefined
            }))
        ]
      })
      if (!created) return
      reset()
      void openSession(created.session)
    } finally {
      setBusy(false)
    }
  }

  return {
    candidates,
    selected,
    paid,
    hostKey: host?.key ?? null,
    canStart: Boolean(host) && !busy,
    busy,
    toggle,
    togglePaid,
    setHost: (key) => setPickedHost(key),
    reset,
    submit
  }
}

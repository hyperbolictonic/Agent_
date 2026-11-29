import { useState } from 'react'
import type { SpendMode } from '../../../../shared/spend'
import type { ChatCandidate } from './chat-participant-picker'
import { agentIconFor } from '@/lib/agent-icons'
import { OPEN_CODE_COLOR } from './agent-avatar'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'

/** Start callback from the agent picker: a plain session in the chosen agent's workspace. */
type StartSession = (
  botID?: string | null,
  agent?: string | null,
  options?: { spendMode?: SpendMode }
) => Promise<void>

/** Everything the new-conversation dialog needs to start a session or a chat. */
export function useNewConversation({
  selected,
  primaryAgent,
  start
}: {
  selected: string | null
  primaryAgent: string | null
  start: StartSession
}): {
  invites: ChatCandidate[]
  invited: Set<string>
  paid: Set<string>
  hostPaid: boolean
  busy: boolean
  toggleInvite: (key: string) => void
  togglePaid: (key: string) => void
  setHostPaid: (paid: boolean) => void
  reset: () => void
  submit: () => Promise<void>
} {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const createChat = useChatStore((state) => state.create)
  const openSession = useAppStore((state) => state.openSession)
  const [invited, setInvited] = useState<Set<string>>(new Set())
  const [paid, setPaid] = useState<Set<string>>(new Set())
  const [hostPaid, setHostPaid] = useState(false)
  const [busy, setBusy] = useState(false)

  const invites: ChatCandidate[] = [
    ...bots
      .filter((bot) => bot.id !== selected)
      .map((bot) => ({
        key: `agent:${bot.id}`,
        kind: 'agent' as const,
        id: bot.id,
        name: bot.name,
        color: bot.color,
        src: agentIconFor(bot.avatar),
        background: bot.avatarBackground
      })),
    ...agents
      .filter((agent) => agent.id !== primaryAgent)
      .map((agent) => ({
        key: `opencode:${agent.id}`,
        kind: 'opencode' as const,
        id: agent.id,
        name: agent.name,
        color: OPEN_CODE_COLOR,
        badge: 'OC'
      }))
  ]
  const chosen = invites.filter((candidate) => invited.has(candidate.key))

  const reset = (): void => {
    setInvited(new Set())
    setPaid(new Set())
    setHostPaid(false)
  }

  const toggle = (setter: typeof setInvited, key: string): void => {
    setter((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const modeOf = (key: string): SpendMode => (paid.has(key) ? 'paid' : 'free')

  const submit = async (): Promise<void> => {
    if (!selected || busy) return
    setBusy(true)
    try {
      if (chosen.length === 0) {
        await start(selected, primaryAgent ?? undefined, {
          spendMode: hostPaid ? 'paid' : 'free'
        })
        reset()
        return
      }

      const host = bots.find((bot) => bot.id === selected)
      const created = await createChat({
        primaryAgent: primaryAgent ?? undefined,
        participants: [
          {
            kind: 'agent',
            id: selected,
            name: host?.name ?? 'Agent',
            spendMode: hostPaid ? 'paid' : 'free'
          },
          ...chosen.map((candidate) => ({
            kind: candidate.kind,
            id: candidate.id,
            name: candidate.name,
            spendMode: candidate.kind === 'agent' ? modeOf(candidate.key) : undefined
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
    invites,
    invited,
    paid,
    hostPaid,
    busy,
    toggleInvite: (key) => toggle(setInvited, key),
    togglePaid: (key) => toggle(setPaid, key),
    setHostPaid,
    reset,
    submit
  }
}

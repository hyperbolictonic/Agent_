import { useState } from 'react'
import type { SpendMode } from '../../../../shared/spend'
import type { Team } from '../../../../shared/team-types'
import { chatCandidates, type ChatCandidate } from './chat-candidates'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useTeamStore } from '@/stores/team-store'

/** The conversation roster: pick one or many, and one of your agents hosts it. */
export function useNewConversation(): {
  candidates: ChatCandidate[]
  selected: Set<string>
  paid: Set<string>
  hostKey: string | null
  teams: Team[]
  team: Team | null
  brief: string
  missingMembers: number
  canStart: boolean
  busy: boolean
  toggle: (key: string) => void
  togglePaid: (key: string) => void
  setHost: (key: string) => void
  applyTeam: (id: string | null) => void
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
  const teams = useTeamStore((state) => state.teams)

  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [paid, setPaid] = useState<Set<string>>(new Set())
  const [pickedHost, setPickedHost] = useState<string | null>(null)
  const [teamID, setTeamID] = useState<string | null>(null)
  const [brief, setBrief] = useState('')
  const [busy, setBusy] = useState(false)

  const candidates: ChatCandidate[] = chatCandidates(bots, agents, showOpenCodeAgents)
  const team = teams.find((item) => item.id === teamID) ?? null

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
  const missingMembers = team
    ? team.members.filter(
        (member) => !candidates.some((candidate) => candidate.key === `${member.kind}:${member.id}`)
      ).length
    : 0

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

  const applyTeam = (id: string | null): void => {
    if (!id) {
      setTeamID(null)
      setBrief('')
      return
    }
    const next = teams.find((item) => item.id === id)
    if (!next) return
    setTeamID(id)
    setBrief(next.brief)
    setPaid(new Set())
    setPickedHost(null)
    setPicked(new Set(next.members.map((member) => `${member.kind}:${member.id}`)))
  }

  const reset = (): void => {
    setPicked(null)
    setPaid(new Set())
    setPickedHost(null)
    setTeamID(null)
    setBrief('')
  }

  const submit = async (): Promise<void> => {
    if (!host || busy) return
    setBusy(true)
    try {
      const modeOf = (candidate: ChatCandidate): SpendMode =>
        paid.has(candidate.key) ? 'paid' : 'free'

      if (chosen.length === 1 && !team) {
        await createSession(host.id, undefined, { spendMode: modeOf(host) })
        reset()
        return
      }

      const created = await createChat({
        brief: brief.trim() || undefined,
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
    teams,
    team,
    brief,
    missingMembers,
    canStart: Boolean(host) && !busy,
    busy,
    toggle,
    togglePaid,
    setHost: (key) => setPickedHost(key),
    applyTeam,
    reset,
    submit
  }
}

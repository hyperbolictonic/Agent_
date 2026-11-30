import { useState } from 'react'
import type { SpendMode } from '../../../../shared/spend'
import type { Team } from '../../../../shared/team-types'
import type { Project } from '../../../../shared/project-types'
import { combineTeamBriefs, teamMemberKeys } from '../../../../shared/team-merge'
import { chatCandidates, type ChatCandidate } from './chat-candidates'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useProjectStore } from '@/stores/project-store'
import { useTeamStore } from '@/stores/team-store'

/** The conversation roster: pick one or many, and one of your agents hosts it. */
export function useNewConversation(): {
  candidates: ChatCandidate[]
  selected: Set<string>
  paid: Set<string>
  hostKey: string | null
  teams: Team[]
  projects: Project[]
  project: Project | null
  projectID: string | null
  projectTeams: Team[]
  projectTeam: Team | null
  teamID: string | null
  applied: Team[]
  brief: string
  missingMembers: number
  isChat: boolean
  workspaceParent: string | null
  canStart: boolean
  busy: boolean
  toggle: (key: string) => void
  togglePaid: (key: string) => void
  setHost: (key: string) => void
  setProject: (id: string | null) => void
  setTeam: (id: string | null) => void
  applyTeam: (id: string) => void
  removeTeam: (id: string) => void
  clearTeams: () => void
  chooseWorkspaceParent: () => Promise<void>
  clearWorkspaceParent: () => void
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
  const projects = useProjectStore((state) => state.projects)

  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [paid, setPaid] = useState<Set<string>>(new Set())
  const [pickedHost, setPickedHost] = useState<string | null>(null)
  const [teamIDs, setTeamIDs] = useState<string[]>([])
  const [projectID, setProjectID] = useState<string | null>(null)
  const [projectTeamID, setProjectTeamID] = useState<string | null>(null)
  const [workspaceParent, setWorkspaceParent] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const candidates: ChatCandidate[] = chatCandidates(bots, agents, showOpenCodeAgents)
  const applied = teamIDs
    .map((id) => teams.find((item) => item.id === id))
    .filter((item): item is Team => Boolean(item))
  const brief = combineTeamBriefs(applied)
  const project = projects.find((item) => item.id === projectID) ?? null
  const projectTeams = (project?.teams ?? [])
    .map((ref) => teams.find((team) => team.id === ref.id))
    .filter((team): team is Team => Boolean(team))
  const projectTeam =
    projectTeams.find((team) => team.id === projectTeamID) ?? projectTeams[0] ?? null
  const projectKeys = new Set(
    project
      ? project.teams?.length
        ? (projectTeam?.members.map((member) => `${member.kind}:${member.id}`) ?? [])
        : project.participants.map((member) => `${member.kind}:${member.id}`)
      : []
  )
  const projectPaid = new Set(
    project
      ? project.participants
          .filter(
            (member) =>
              member.spendMode === 'paid' && projectKeys.has(`${member.kind}:${member.id}`)
          )
          .map((member) => `${member.kind}:${member.id}`)
      : []
  )

  const defaultHostKey = bots.some((bot) => bot.id === activeBotID)
    ? `agent:${activeBotID}`
    : bots[0]
      ? `agent:${bots[0].id}`
      : null
  const initial = defaultHostKey ? new Set([defaultHostKey]) : new Set<string>()
  const selected = project
    ? projectKeys
    : (picked ?? (applied.length ? teamMemberKeys(applied) : initial))
  const chosen = candidates.filter((candidate) => selected.has(candidate.key))
  const agentsInChat = chosen.filter((candidate) => candidate.kind === 'agent')
  const projectHost = project
    ? (agentsInChat.find((candidate) => candidate.kind === 'agent') ?? null)
    : null
  const derivedHost =
    projectHost ??
    agentsInChat.find((candidate) => candidate.id === activeBotID) ??
    agentsInChat[0] ??
    null
  const host = project
    ? derivedHost
    : (agentsInChat.find((candidate) => candidate.key === pickedHost) ?? derivedHost)
  const missingMembers = [...teamMemberKeys(applied)].filter(
    (key) => !candidates.some((candidate) => candidate.key === key)
  ).length
  const isChat = Boolean(project) || chosen.length > 1 || applied.length > 0
  const spend = project ? projectPaid : paid

  const toggle = (key: string): void => {
    if (project) return
    setPicked((current) => {
      const next = new Set(current ?? selected)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const togglePaid = (key: string): void => {
    if (project) return
    setPaid((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const setProject = (id: string | null): void => {
    setProjectID(id)
    setProjectTeamID(null)
    setPicked(null)
    setPickedHost(null)
    setTeamIDs([])
  }

  const setTeam = (id: string | null): void => setProjectTeamID(id)

  const applyTeam = (id: string): void => {
    if (!teams.some((item) => item.id === id)) return
    setProjectID(null)
    setProjectTeamID(null)
    setTeamIDs((current) => (current.includes(id) ? current : [...current, id]))
    setPicked(null)
    setPickedHost(null)
  }

  const removeTeam = (id: string): void => {
    setTeamIDs((current) => current.filter((item) => item !== id))
    setPicked(null)
  }

  const clearTeams = (): void => {
    setTeamIDs([])
    setPicked(null)
    setPickedHost(null)
  }

  const clearWorkspaceParent = (): void => setWorkspaceParent(null)

  const chooseWorkspaceParent = async (): Promise<void> => {
    const folder = await window.api.chooseWorkspaceFolder()
    if (folder) setWorkspaceParent(folder)
  }

  const reset = (): void => {
    setPicked(null)
    setPaid(new Set())
    setPickedHost(null)
    setTeamIDs([])
    setProjectID(null)
    setProjectTeamID(null)
    setWorkspaceParent(null)
  }

  const submit = async (): Promise<void> => {
    if (!host || busy) return
    setBusy(true)
    try {
      const modeOf = (candidate: ChatCandidate): SpendMode =>
        paid.has(candidate.key) ? 'paid' : 'free'

      if (project) {
        const created = await createChat({
          projectID: project.id,
          teamID: projectTeam?.id,
          participants: project.participants.map((member) => ({
            kind: member.kind,
            id: member.id,
            name: member.name,
            spendMode: member.spendMode
          }))
        })
        if (!created) return
        reset()
        void openSession(created.session)
        return
      }

      if (chosen.length === 1 && applied.length === 0) {
        await createSession(host.id, undefined, { spendMode: modeOf(host) })
        reset()
        return
      }

      const created = await createChat({
        brief: brief.trim() || undefined,
        teams: applied.length
          ? applied.map((team) => ({ id: team.id, name: team.name }))
          : undefined,
        workspaceParent: isChat ? (workspaceParent ?? undefined) : undefined,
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
    paid: spend,
    hostKey: host?.key ?? null,
    teams,
    projects,
    project,
    projectID,
    projectTeams,
    projectTeam,
    teamID: projectTeam?.id ?? null,
    applied,
    brief,
    missingMembers,
    isChat,
    workspaceParent,
    canStart: Boolean(host) && !busy,
    busy,
    toggle,
    togglePaid,
    setHost: (key) => setPickedHost(key),
    setProject,
    setTeam,
    applyTeam,
    removeTeam,
    clearTeams,
    chooseWorkspaceParent,
    clearWorkspaceParent,
    reset,
    submit
  }
}

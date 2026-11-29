import { useState } from 'react'
import type { Bot } from '../../../../shared/types'
import type { Team, TeamStage } from '../../../../shared/team-types'
import { useTeamStore } from '@/stores/team-store'

/** Editable team draft plus its save/delete actions. */
export function useTeamDraft(
  team: Team,
  bots: Bot[],
  onSaved: () => void,
  onDeleted: () => void
): {
  name: string
  setName: (value: string) => void
  leaderID: string | null
  changeLeader: (value: string) => void
  memberIDs: Set<string>
  toggleMember: (id: string) => void
  instructions: string
  setInstructions: (value: string) => void
  stages: TeamStage[]
  setStages: (value: TeamStage[]) => void
  deleting: boolean
  setDeleting: (value: boolean) => void
  canSave: boolean
  save: () => Promise<void>
  remove: () => Promise<void>
} {
  const updateTeam = useTeamStore((state) => state.updateTeam)
  const removeTeam = useTeamStore((state) => state.removeTeam)
  const [name, setName] = useState(team.name)
  const [leaderID, setLeaderID] = useState<string | null>(team.leaderID)
  const [memberIDs, setMemberIDs] = useState<Set<string>>(
    () => new Set(team.memberIDs.filter((id) => bots.some((bot) => bot.id === id)))
  )
  const [instructions, setInstructions] = useState(team.instructions)
  const [stages, setStages] = useState<TeamStage[]>(team.stages)
  const [deleting, setDeleting] = useState(false)

  const changeLeader = (value: string): void => {
    if (value === 'none') {
      setLeaderID(null)
      return
    }
    setLeaderID(value)
    setMemberIDs((current) => new Set(current).add(value))
  }

  const toggleMember = (id: string): void => {
    if (id === leaderID) return
    setMemberIDs((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const save = async (): Promise<void> => {
    const value = name.trim()
    if (!value || stages.length < 2) return
    const updated = await updateTeam({
      id: team.id,
      name: value,
      leaderID,
      memberIDs: [...memberIDs],
      instructions,
      stages
    })
    if (updated) onSaved()
  }

  const remove = async (): Promise<void> => {
    await removeTeam(team.id)
    setDeleting(false)
    onDeleted()
  }

  return {
    name,
    setName,
    leaderID,
    changeLeader,
    memberIDs,
    toggleMember,
    instructions,
    setInstructions,
    stages,
    setStages,
    deleting,
    setDeleting,
    canSave: Boolean(name.trim()) && stages.length >= 2,
    save,
    remove
  }
}

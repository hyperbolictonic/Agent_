import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { useTeamStore } from '@/stores/team-store'
import { MissionBoard } from './mission-board'
import { MissionCreateDialog } from './mission-create-dialog'
import { TeamOverview } from './team-overview'

/** Main column for the selected team: summary, missions, and board. */
export function TeamManager(): React.JSX.Element {
  const teams = useTeamStore((state) => state.teams)
  const missions = useTeamStore((state) => state.missions)
  const selectedTeamID = useTeamStore((state) => state.selectedTeamID)
  const selectedMissionID = useTeamStore((state) => state.selectedMissionID)
  const selectMission = useTeamStore((state) => state.selectMission)
  const error = useTeamStore((state) => state.error)
  const bots = useAppStore((state) => state.bots)
  const [creatingMission, setCreatingMission] = useState(false)

  const team = teams.find((item) => item.id === selectedTeamID)
  const teamMissions = team ? missions.filter((mission) => mission.teamID === team.id) : []
  const mission = teamMissions.find((item) => item.id === selectedMissionID)

  if (!team) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <HintText>{label('teams.noSelection')}</HintText>
      </div>
    )
  }

  if (mission) {
    return (
      <MissionBoard team={team} mission={mission} bots={bots} onBack={() => selectMission(null)} />
    )
  }

  return (
    <>
      <TeamOverview
        team={team}
        bots={bots}
        missions={teamMissions}
        error={error}
        onNewMission={() => setCreatingMission(true)}
        onOpenMission={(item) => selectMission(item.id)}
      />
      <MissionCreateDialog
        teamID={team.id}
        open={creatingMission}
        onOpenChange={setCreatingMission}
      />
    </>
  )
}

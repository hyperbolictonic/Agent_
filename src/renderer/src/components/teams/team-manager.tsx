import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Room } from '../../../../shared/team-types'
import { HintText } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { useTeamStore } from '@/stores/team-store'
import { MissionBoard } from './mission-board'
import { MissionCreateDialog } from './mission-create-dialog'
import { RoomNameDialog } from './room-name-dialog'
import { RoomView } from './room-view'
import { TeamOverview } from './team-overview'

/** Main column for the selected team: rooms, missions, and their views. */
export function TeamManager(): React.JSX.Element {
  const teams = useTeamStore((state) => state.teams)
  const missions = useTeamStore((state) => state.missions)
  const rooms = useTeamStore((state) => state.rooms)
  const selectedTeamID = useTeamStore((state) => state.selectedTeamID)
  const selectedMissionID = useTeamStore((state) => state.selectedMissionID)
  const selectedRoomID = useTeamStore((state) => state.selectedRoomID)
  const selectMission = useTeamStore((state) => state.selectMission)
  const selectRoom = useTeamStore((state) => state.selectRoom)
  const error = useTeamStore((state) => state.error)
  const bots = useAppStore((state) => state.bots)
  const [creatingMission, setCreatingMission] = useState(false)
  const [creatingRoom, setCreatingRoom] = useState(false)

  const team = teams.find((item) => item.id === selectedTeamID)
  const teamMissions = team ? missions.filter((mission) => mission.teamID === team.id) : []
  const teamRooms = team ? rooms.filter((room) => room.teamID === team.id) : []
  const mission = teamMissions.find((item) => item.id === selectedMissionID)
  const room = teamRooms.find((item) => item.id === selectedRoomID)

  if (!team) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <HintText>{label('teams.noSelection')}</HintText>
      </div>
    )
  }

  if (room) {
    return <RoomView room={room} team={team} bots={bots} onBack={() => selectRoom(null)} />
  }

  if (mission) {
    return (
      <MissionBoard team={team} mission={mission} bots={bots} onBack={() => selectMission(null)} />
    )
  }

  const openRoom = (item: Room): void => {
    selectRoom(item.id)
  }

  return (
    <>
      <TeamOverview
        team={team}
        bots={bots}
        rooms={teamRooms}
        missions={teamMissions}
        error={error}
        onNewRoom={() => setCreatingRoom(true)}
        onOpenRoom={openRoom}
        onNewMission={() => setCreatingMission(true)}
        onOpenMission={(item) => selectMission(item.id)}
      />
      <MissionCreateDialog
        teamID={team.id}
        open={creatingMission}
        onOpenChange={setCreatingMission}
      />
      <RoomNameDialog
        key={creatingRoom ? 'new' : 'closed'}
        open={creatingRoom}
        onOpenChange={setCreatingRoom}
        teamID={team.id}
      />
    </>
  )
}

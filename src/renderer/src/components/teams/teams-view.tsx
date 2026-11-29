import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { useTeamStore } from '@/stores/team-store'
import { AgentAvatar } from '@/components/shell/agent-avatar'

/** Sidebar roster of durable teams, selected for missions. */
export function TeamsView(): React.JSX.Element {
  const teams = useTeamStore((state) => state.teams)
  const selectedTeamID = useTeamStore((state) => state.selectedTeamID)
  const selectTeam = useTeamStore((state) => state.selectTeam)
  const bots = useAppStore((state) => state.bots)

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label('module.teams.name')}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {teams.map((team) => {
            const leader = bots.find((bot) => bot.id === team.leaderID)
            return (
              <SidebarMenuItem key={team.id}>
                <SidebarMenuButton
                  isActive={team.id === selectedTeamID}
                  onClick={() => selectTeam(team.id)}
                  tooltip={team.name}
                >
                  <AgentAvatar name={team.name} color={leader?.color ?? '#818cf8'} />
                  <span className="truncate">{team.name}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
        {teams.length === 0 ? <HintText>{label('teams.empty')}</HintText> : null}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

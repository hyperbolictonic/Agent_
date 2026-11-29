import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Team } from '../../../../shared/team-types'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { AddCard, CardGrid, SettingsCard } from '@/components/settings/settings-cards'
import { DetailHeader, PanelFlow } from '@/components/settings/panel-flow'
import { usePanelFlow } from '@/components/settings/use-panel-flow'
import { useAppStore } from '@/stores/app-store'
import { useTeamStore } from '@/stores/team-store'
import { TeamCreateDialog } from '@/components/teams/team-create-dialog'
import { TeamEditor } from '@/components/teams/team-editor'

function TeamCard({
  team,
  bots,
  onOpen
}: {
  team: Team
  bots: Bot[]
  onOpen: () => void
}): React.JSX.Element {
  const leader = bots.find((bot) => bot.id === team.leaderID)
  return (
    <SettingsCard id={`team-card-${team.id}`} onClick={onOpen} className="flex-col">
      <span className="flex w-full items-center gap-3">
        <AgentAvatar name={team.name} color={leader?.color ?? '#818cf8'} />
        <span className="flex-1 shrink basis-0 min-w-0">
          <span className="block truncate text-sm font-medium">{team.name}</span>
          <span className="text-xs leading-4 text-muted-foreground">
            {label('teams.memberCount', { count: team.memberIDs.length })}
          </span>
        </span>
      </span>
      <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
        {team.stages.map((stage) => stage.name).join(' → ')}
      </span>
    </SettingsCard>
  )
}

/** Team grid and one-team editor for Settings. */
export function TeamsSettings(): React.JSX.Element {
  const teams = useTeamStore((state) => state.teams)
  const bots = useAppStore((state) => state.bots)
  const flow = usePanelFlow(teams, (team) => team.id)
  const [creating, setCreating] = useState(false)

  const open = (team: Team): void => {
    flow.open(team, `team-card-${team.id}`)
  }

  const back = (): void => {
    if (flow.selected) flow.back(`team-card-${flow.selected.id}`)
    else flow.back()
  }

  const deleted = (): void => {
    flow.back('team-add-card')
  }

  return (
    <>
      <PanelFlow
        list={
          <CardGrid>
            <AddCard
              id="team-add-card"
              label={label('teams.new')}
              onClick={() => setCreating(true)}
            />
            {teams.map((team) => (
              <TeamCard key={team.id} team={team} bots={bots} onOpen={() => open(team)} />
            ))}
          </CardGrid>
        }
        detail={
          flow.selected ? (
            <>
              <DetailHeader backLabel={label('teams.back')} onBack={back} />
              <TeamEditor
                key={flow.selected.id}
                team={flow.selected}
                bots={bots}
                onSaved={back}
                onDeleted={deleted}
              />
            </>
          ) : null
        }
      />

      <TeamCreateDialog open={creating} onOpenChange={setCreating} onCreated={open} />
    </>
  )
}

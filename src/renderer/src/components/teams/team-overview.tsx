import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Mission, Team } from '../../../../shared/team-types'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import { AddCard, CardGrid } from '@/components/settings/settings-cards'
import { MissionCard } from './mission-card'
import { TeamSummary } from './team-summary'

/** Team context plus its mission grid. */
export function TeamOverview({
  team,
  bots,
  missions,
  error,
  onNewMission,
  onOpenMission
}: {
  team: Team
  bots: Bot[]
  missions: Mission[]
  error: string | null
  onNewMission: () => void
  onOpenMission: (mission: Mission) => void
}): React.JSX.Element {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center border-b border-border/60 px-6">
        <div className="min-w-0">
          <h1 className="min-w-0 truncate text-sm font-medium">{team.name}</h1>
          <p className="truncate text-[11px] leading-4 text-muted-foreground">
            {label('teams.settingsHint')}
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="@container mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6">
          {error ? (
            <div role="alert">
              <HintText tone="danger">{error}</HintText>
            </div>
          ) : null}

          <TeamSummary team={team} bots={bots} onNewMission={onNewMission} />

          <section className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium leading-5">{label('missions.title')}</h2>
              <span className="text-xs leading-4 text-muted-foreground">
                {label('missions.missionCount', { count: missions.length })}
              </span>
            </div>
            {missions.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-10 text-center">
                <p className="text-sm leading-6 text-muted-foreground">{label('missions.empty')}</p>
                <Button size="sm" onClick={onNewMission}>
                  {label('missions.new')}
                </Button>
              </div>
            ) : (
              <CardGrid>
                <AddCard label={label('missions.new')} onClick={onNewMission} />
                {missions.map((mission) => (
                  <MissionCard
                    key={mission.id}
                    mission={mission}
                    onOpen={() => onOpenMission(mission)}
                  />
                ))}
              </CardGrid>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

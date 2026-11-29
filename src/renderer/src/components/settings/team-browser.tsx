import { label } from '../../../../shared/labels'
import type { Team } from '../../../../shared/team-types'
import { Stack, Title } from '@/components/common'
import { AddCard, CardGrid, SettingsCard } from './settings-cards'

function TeamCard({ team, onOpen }: { team: Team; onOpen: () => void }): React.JSX.Element {
  return (
    <SettingsCard id={`team-card-${team.id}`} onClick={onOpen} className="flex-col">
      <span className="flex w-full items-center gap-2">
        <Title truncate className="min-w-0">
          {team.name}
        </Title>
        <span className="ms-auto text-xs text-muted-foreground">
          {label(team.members.length === 1 ? 'teams.memberOne' : 'teams.memberCount', {
            count: team.members.length
          })}
        </span>
      </span>
      <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
        {team.brief || label('teams.noBrief')}
      </span>
    </SettingsCard>
  )
}

/** Team cards with a New team card first. */
export function TeamBrowser({
  teams,
  onOpen,
  onNew
}: {
  teams: Team[]
  onOpen: (team: Team) => void
  onNew: () => void
}): React.JSX.Element {
  return (
    <Stack>
      <CardGrid>
        <AddCard id="team-add-card" label={label('teams.new')} onClick={onNew} />
        {teams.map((team) => (
          <TeamCard key={team.id} team={team} onOpen={() => onOpen(team)} />
        ))}
      </CardGrid>
    </Stack>
  )
}

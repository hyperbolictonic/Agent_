import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Mission, Room, Team } from '../../../../shared/team-types'
import { Grow, HintText, MetaText, PageColumn, Stack, Title } from '@/components/common'
import { Button } from '@/components/ui/button'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { AddCard, CardGrid, SettingsCard } from '@/components/settings/settings-cards'
import { MissionCard } from './mission-card'
import { TeamSummary } from './team-summary'

/** Header, grid, add card, and empty state for one team section. */
function TeamSection({
  title,
  count,
  countLabel,
  empty,
  addLabel,
  onAdd,
  children
}: {
  title: string
  count: number
  countLabel: string
  empty: string
  addLabel: string
  onAdd: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Stack as="section">
      <div className="flex items-center justify-between gap-3">
        <Title as="h2">{title}</Title>
        <MetaText>{countLabel}</MetaText>
      </div>
      {count === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-10 text-center">
          <p className="text-sm leading-6 text-muted-foreground">{empty}</p>
          <Button size="sm" onClick={onAdd}>
            {addLabel}
          </Button>
        </div>
      ) : (
        <CardGrid>
          <AddCard label={addLabel} onClick={onAdd} />
          {children}
        </CardGrid>
      )}
    </Stack>
  )
}

function RoomCard({
  room,
  lead,
  onOpen
}: {
  room: Room
  lead?: Bot
  onOpen: () => void
}): React.JSX.Element {
  return (
    <SettingsCard id={`room-card-${room.id}`} onClick={onOpen} className="flex-col">
      <span className="flex w-full items-center gap-3">
        <AgentAvatar name={room.name} color={lead?.color ?? '#818cf8'} />
        <Grow>
          <Title truncate className="block">
            {room.name}
          </Title>
          <MetaText>
            {lead ? label('rooms.lead', { name: lead.name }) : label('rooms.noLead')}
          </MetaText>
        </Grow>
      </span>
    </SettingsCard>
  )
}

/** Team context plus its rooms and mission grid. */
export function TeamOverview({
  team,
  bots,
  rooms,
  missions,
  error,
  onNewRoom,
  onOpenRoom,
  onNewMission,
  onOpenMission
}: {
  team: Team
  bots: Bot[]
  rooms: Room[]
  missions: Mission[]
  error: string | null
  onNewRoom: () => void
  onOpenRoom: (room: Room) => void
  onNewMission: () => void
  onOpenMission: (mission: Mission) => void
}): React.JSX.Element {
  return (
    <PageColumn className="overflow-hidden">
      <header className="flex h-12 shrink-0 items-center border-b border-border/60 px-6">
        <div className="min-w-0">
          <Title as="h1" truncate>
            {team.name}
          </Title>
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

          <TeamSection
            title={label('rooms.title')}
            count={rooms.length}
            countLabel={label('rooms.count', { count: rooms.length })}
            empty={label('rooms.empty')}
            addLabel={label('rooms.new')}
            onAdd={onNewRoom}
          >
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                lead={bots.find((bot) => bot.id === room.botID)}
                onOpen={() => onOpenRoom(room)}
              />
            ))}
          </TeamSection>

          <TeamSection
            title={label('missions.title')}
            count={missions.length}
            countLabel={label('missions.missionCount', { count: missions.length })}
            empty={label('missions.empty')}
            addLabel={label('missions.new')}
            onAdd={onNewMission}
          >
            {missions.map((mission) => (
              <MissionCard
                key={mission.id}
                mission={mission}
                onOpen={() => onOpenMission(mission)}
              />
            ))}
          </TeamSection>
        </div>
      </div>
    </PageColumn>
  )
}

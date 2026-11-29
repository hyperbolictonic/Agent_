import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Team } from '../../../../shared/team-types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FieldLabel } from '@/components/common'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { agentIconFor } from '@/lib/agent-icons'

function TeamHeader({
  team,
  leader,
  memberCount,
  onNewMission
}: {
  team: Team
  leader?: Bot
  memberCount: number
  onNewMission: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <AgentAvatar name={team.name} color={leader?.color ?? '#818cf8'} size="lg" />
        <div className="min-w-0">
          <h2 className="truncate text-base font-medium">{team.name}</h2>
          <p className="text-sm leading-5 text-muted-foreground">
            {label('teams.memberCount', { count: memberCount })}
          </p>
        </div>
      </div>
      <Button size="sm" onClick={onNewMission}>
        <PlusIcon />
        {label('missions.new')}
      </Button>
    </div>
  )
}

function TeamPeople({ leader, members }: { leader?: Bot; members: Bot[] }): React.JSX.Element {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col space-y-1.5">
        <FieldLabel>{label('teams.leader')}</FieldLabel>
        {leader ? (
          <span className="flex items-center gap-2 text-sm">
            <AgentAvatar
              name={leader.name}
              color={leader.color}
              src={agentIconFor(leader.avatar)}
              background={leader.avatarBackground}
            />
            <span className="truncate">{leader.name}</span>
          </span>
        ) : (
          <span className="text-sm leading-5 text-muted-foreground">{label('teams.noLeader')}</span>
        )}
      </div>
      <div className="flex min-w-0 flex-col space-y-2">
        <FieldLabel>{label('teams.members')}</FieldLabel>
        <span className="flex flex-wrap items-center gap-1.5">
          {members.slice(0, 6).map((bot) => (
            <span key={bot.id} title={bot.name}>
              <AgentAvatar
                name={bot.name}
                color={bot.color}
                src={agentIconFor(bot.avatar)}
                background={bot.avatarBackground}
              />
            </span>
          ))}
          {members.length > 6 ? (
            <span className="text-xs leading-4 text-muted-foreground">+{members.length - 6}</span>
          ) : null}
          {members.length === 0 ? (
            <span className="text-sm leading-5 text-muted-foreground">
              {label('teams.noMembers')}
            </span>
          ) : null}
        </span>
      </div>
    </div>
  )
}

function WorkflowStrip({ stages }: { stages: Team['stages'] }): React.JSX.Element {
  return (
    <div className="flex flex-col space-y-1.5">
      <FieldLabel>{label('teams.workflow')}</FieldLabel>
      <div className="flex flex-wrap items-center gap-1.5">
        {stages.map((stage, index) => (
          <span key={stage.id} className="flex items-center gap-1">
            <Badge variant="secondary">{stage.name}</Badge>
            {index < stages.length - 1 ? (
              <ChevronRightIcon className="size-3 text-muted-foreground" />
            ) : null}
          </span>
        ))}
      </div>
    </div>
  )
}

/** The durable identity, members, workflow, and home of a team. */
export function TeamSummary({
  team,
  bots,
  onNewMission
}: {
  team: Team
  bots: Bot[]
  onNewMission: () => void
}): React.JSX.Element {
  const leader = bots.find((bot) => bot.id === team.leaderID)
  const members = team.memberIDs
    .map((id) => bots.find((bot) => bot.id === id))
    .filter((bot): bot is Bot => Boolean(bot))

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <TeamHeader
        team={team}
        leader={leader}
        memberCount={members.length}
        onNewMission={onNewMission}
      />
      <TeamPeople leader={leader} members={members} />
      <WorkflowStrip stages={team.stages} />
      <div className="flex min-w-0 flex-col space-y-2">
        <FieldLabel>{label('teams.home')}</FieldLabel>
        <span className="truncate font-mono text-xs text-muted-foreground" title={team.home}>
          {team.home}
        </span>
      </div>
    </div>
  )
}

import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import { EnumSelect, HintText, SectionHeading, ToggleSwitch } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { AgentAvatar } from '@/components/shell/agent-avatar'

const NO_LEADER = 'none'

/** Choose the team leader from the app agents. */
export function LeaderPicker({
  bots,
  leaderID,
  onChange
}: {
  bots: Bot[]
  leaderID: string | null
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col items-start gap-1">
      <EnumSelect
        value={leaderID ?? NO_LEADER}
        options={[
          { value: NO_LEADER, label: label('teams.noLeader') },
          ...bots.map((bot) => ({ value: bot.id, label: bot.name }))
        ]}
        ariaLabel={label('teams.leader')}
        onChange={onChange}
        className="w-56"
      />
      <HintText className="p-0">{label('teams.leaderHint')}</HintText>
    </div>
  )
}

/** Toggle app agents into the team roster. */
export function MemberList({
  bots,
  leaderID,
  memberIDs,
  onToggle
}: {
  bots: Bot[]
  leaderID: string | null
  memberIDs: Set<string>
  onToggle: (id: string) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2.5">
      <SectionHeading title={label('teams.members')} hint={label('teams.membersHint')} />
      {bots.length === 0 ? <HintText className="p-0">{label('teams.noMembers')}</HintText> : null}
      <div className="divide-y divide-border rounded-lg border border-border">
        {bots.map((bot) => (
          <div key={bot.id} className="flex items-center gap-3 px-3 py-2">
            <AgentAvatar name={bot.name} color={bot.color} background={bot.avatarBackground} />
            <span className="min-w-0 flex-1 truncate text-sm">{bot.name}</span>
            {bot.id === leaderID ? (
              <Badge variant="secondary">{label('teams.leader')}</Badge>
            ) : null}
            <ToggleSwitch
              checked={bot.id === leaderID || memberIDs.has(bot.id)}
              disabled={bot.id === leaderID}
              labelText={label('teams.toggleMember', { name: bot.name })}
              onChange={() => onToggle(bot.id)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

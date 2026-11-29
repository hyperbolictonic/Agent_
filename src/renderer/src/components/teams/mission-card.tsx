import { label } from '../../../../shared/labels'
import type { LabelKey } from '../../../../shared/labels'
import type { Mission, MissionStatus } from '../../../../shared/team-types'
import { isCardBlocked, isCardDone } from '../../../../shared/team-workflow'
import { Badge } from '@/components/ui/badge'
import { SettingsCard } from '@/components/settings/settings-cards'
import { Grow, Title } from '@/components/common'

const STATUS_LABEL: Record<MissionStatus, LabelKey> = {
  active: 'missions.status.active',
  done: 'missions.status.done',
  archived: 'missions.status.archived'
}

/** A mission in the team overview, with progress and blocked work. */
export function MissionCard({
  mission,
  onOpen
}: {
  mission: Mission
  onOpen: () => void
}): React.JSX.Element {
  const done = mission.cards.filter((card) => isCardDone(card, mission.stages)).length
  const blocked = mission.cards.filter((card) => isCardBlocked(card, mission)).length

  return (
    <SettingsCard onClick={onOpen} className="flex-col">
      <span className="flex w-full items-start justify-between gap-2">
        <Grow>
          <Title truncate className="block">
            {mission.title}
          </Title>
          <span className="mt-1 line-clamp-2 block text-xs leading-5 text-muted-foreground">
            {mission.goal || label('missions.noGoal')}
          </span>
        </Grow>
        {mission.status !== 'active' ? (
          <Badge variant="secondary">{label(STATUS_LABEL[mission.status])}</Badge>
        ) : null}
      </span>
      <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{label('missions.progress', { done, total: mission.cards.length })}</span>
        {blocked > 0 ? (
          <Badge variant="outline">{label('missions.blockedCount', { count: blocked })}</Badge>
        ) : null}
      </span>
    </SettingsCard>
  )
}

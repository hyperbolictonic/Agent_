import { BanIcon, CheckIcon, CircleIcon, MoreHorizontalIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Mission, MissionCard, TeamStage } from '../../../../shared/team-types'
import { isCardBlocked, isCardDone } from '../../../../shared/team-workflow'
import { agentIconFor } from '@/lib/agent-icons'
import { MetaText } from '@/components/common'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

/** Badge parts for a card's current state: blocked, ready, or done. */
function cardStatus(
  card: MissionCard,
  mission: Mission
): {
  variant: 'destructive' | 'secondary' | 'outline'
  text: string
  Icon: typeof CheckIcon
} {
  if (isCardDone(card, mission.stages)) {
    return { variant: 'secondary', text: label('cards.done'), Icon: CheckIcon }
  }
  if (isCardBlocked(card, mission)) {
    return { variant: 'destructive', text: label('cards.blocked'), Icon: BanIcon }
  }
  return { variant: 'outline', text: label('cards.ready'), Icon: CircleIcon }
}

/** Overflow menu with one `Move to {stage}` item per stage; never opens the card. */
function CardMenu({
  card,
  stages,
  onMove
}: {
  card: MissionCard
  stages: TeamStage[]
  onMove: (stageID: string) => void
}): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label('cards.menu', { title: card.title })}
        onClick={(event) => event.stopPropagation()}
        className="absolute top-2 right-2 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <MoreHorizontalIcon className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
        {stages.map((stage) => (
          <DropdownMenuItem
            key={stage.id}
            disabled={stage.id === card.stageID}
            onClick={() => onMove(stage.id)}
          >
            {label('cards.moveTo', { stage: stage.name })}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One board card: the body opens the edit sheet, the menu moves it between stages. */
export function BoardCard({
  card,
  mission,
  assignee,
  onOpen,
  onMove
}: {
  card: MissionCard
  mission: Mission
  assignee: Bot | null
  onOpen: () => void
  onMove: (stageID: string) => void
}): React.JSX.Element {
  const { Icon, text, variant } = cardStatus(card, mission)

  const openOnKey = (event: React.KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onOpen()
  }

  return (
    <div className="relative flex flex-col gap-2 rounded-xl border border-border bg-card p-3 transition-colors hover:bg-muted/40">
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={openOnKey}
        className="flex cursor-pointer flex-col gap-1.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="line-clamp-1 pe-6 text-sm leading-5 font-medium">{card.title}</span>
        {card.description ? (
          <MetaText as="div" className="line-clamp-2">
            {card.description}
          </MetaText>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant={variant}>
          <Icon />
          {text}
        </Badge>
        <span className="flex min-w-0 items-center gap-1.5">
          <AgentAvatar
            name={assignee?.name ?? label('cards.unassigned')}
            color={assignee?.color ?? '#a1a1aa'}
            src={assignee ? agentIconFor(assignee.avatar) : undefined}
            background={assignee?.avatarBackground}
          />
          <span className="min-w-0 truncate text-xs text-muted-foreground">
            {assignee?.name ?? label('cards.unassigned')}
          </span>
        </span>
      </div>
      <CardMenu card={card} stages={mission.stages} onMove={onMove} />
    </div>
  )
}

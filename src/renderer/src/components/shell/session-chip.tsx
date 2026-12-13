import { ChevronRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Bot, SessionSummary } from '../../../../shared/types'
import {
  GROUP_CHIP_TINT,
  GROUP_COLOR_DOT,
  GROUP_TAB_TINT
} from '@/components/tools/terminal-group-colors'
import { insetRing } from '@/components/tools/terminal-focus'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { TAB_FACE, TAB_SHELL, TAB_TINT, tabShellTint } from '@/components/ui/tab-shell'
import { agentIconFor } from '@/lib/agent-icons'
import { AgentAvatar } from './agent-avatar'
import { sessionInitials } from './session-initials'

/**
 * The group chip's chevron: one glyph for both states, turned a quarter while
 * the group is open, so the two states can never drift apart.
 */
const CHIP_CHEVRON =
  'size-3 shrink-0 transition-transform duration-150 motion-reduce:transition-none'

/** The full screen-reader name for a tab, with agent and true nesting depth. */
function tabName(session: SessionSummary, bots: Bot[], main: boolean, depth: number): string {
  if (main) return label('threads.mainTab', { title: session.title })
  const agent =
    session.agent ||
    bots.find((bot) => bot.id === session.botID)?.name ||
    label('sessions.unknownAgent')
  return label('threads.childTab', { title: session.title, agent, depth })
}

/** The condensed chip's avatar: the agent's own, or the session's first initial. */
function ChipAvatar({
  session,
  bots,
  initials
}: {
  session: SessionSummary
  bots: Bot[]
  initials: string
}): React.JSX.Element {
  const bot = bots.find((item) => item.id === session.botID)
  if (bot) {
    return (
      <AgentAvatar
        size="xs"
        name={bot.name}
        color={bot.color}
        src={agentIconFor(bot.avatar)}
        background={bot.avatarBackground}
      />
    )
  }
  return (
    <Avatar size="default" className="size-4" aria-hidden="true">
      <AvatarFallback className="text-[8px] text-muted-foreground">
        {initials.slice(0, 1)}
      </AvatarFallback>
    </Avatar>
  )
}

/**
 * What a thread chip shows: its avatar and title while the strip has room, its
 * avatar and initials when condensed. The width variants are container queries
 * on the scroller, so a narrow strip condenses without measuring anything in
 * script. The avatar is the identity cue and stays at every width but the very
 * narrowest, where two initials are all that fit.
 */
function ChipFace({
  session,
  bots,
  compact
}: {
  session: SessionSummary
  bots: Bot[]
  compact: boolean
}): React.JSX.Element {
  const initials = sessionInitials(session.title)
  if (compact) {
    return (
      <>
        <ChipAvatar session={session} bots={bots} initials={initials} />
        <span className="tabular-nums">{initials}</span>
      </>
    )
  }
  return (
    <>
      <span className="inline-flex shrink-0 @max-[12rem]:hidden">
        <ChipAvatar session={session} bots={bots} initials={initials} />
      </span>
      <span className="truncate @max-[24rem]:hidden">{session.title}</span>
      <span className="hidden tabular-nums @max-[24rem]:block">{initials}</span>
    </>
  )
}

/**
 * A grouped thread chip's shell: the group wash while resting, the stronger
 * wash and the merged bottom edge while it is the open thread, exactly as the
 * terminal strip tints a tab inside a group.
 */
function groupTabShell(active: boolean): string {
  return cn(active ? GROUP_TAB_TINT.active : GROUP_TAB_TINT.idle, active && TAB_TINT.merged)
}

/**
 * The group chip's shell: open keeps the active tab face so it joins the pane,
 * closed takes the group wash. Without a colour the plain idle tab shows instead.
 */
function groupChipShell(expanded: boolean, tinted: boolean): string {
  if (expanded) return tabShellTint({ active: true, merged: true })
  return tinted ? GROUP_CHIP_TINT : tabShellTint({ active: false, merged: true })
}

/**
 * One chip drawn as a physical tab: the shell behind, the button face on top.
 * Every chip is a tab, the group chip included; only the group chip carries the
 * condensed state rather than the session selection.
 */
export function TabChip({
  session,
  bots,
  main,
  active,
  depth,
  compact = false,
  tinted = false,
  onSelect
}: {
  session: SessionSummary
  bots: Bot[]
  main: boolean
  active: boolean
  depth: number
  /** The group is condensed, so this thread shows its initials only. */
  compact?: boolean
  /** The thread's group resolved a colour, so this chip takes the group tint. */
  tinted?: boolean
  onSelect: () => void
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'group relative flex h-6 shrink-0 items-center',
        active ? 'text-foreground' : 'text-muted-foreground',
        main && 'min-w-20 max-w-48',
        !main && compact && 'min-w-12',
        !main && !compact && 'min-w-20 max-w-48 @max-[24rem]:min-w-12 @max-[24rem]:max-w-none'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          TAB_SHELL,
          tinted ? groupTabShell(active) : tabShellTint({ active, merged: true })
        )}
      />
      <button
        type="button"
        role="tab"
        data-chip="session"
        aria-selected={active}
        aria-label={tabName(session, bots, main, depth)}
        title={compact ? session.title : undefined}
        tabIndex={active ? 0 : -1}
        className={cn(
          TAB_FACE,
          'justify-center',
          main && 'px-2',
          active ? 'font-medium' : 'group-hover:text-foreground',
          insetRing
        )}
        onClick={onSelect}
      >
        {main ? (
          <span className="truncate">{session.title}</span>
        ) : (
          <ChipFace session={session} bots={bots} compact={compact} />
        )}
      </button>
    </div>
  )
}

/**
 * The group chip between the root and its threads: it shows how many there are
 * and condenses them. It is a tab so the strip owns nothing but tabs, and its
 * name carries the condensed state, which `aria-selected` alone cannot say.
 */
export function GroupChip({
  count,
  expanded,
  tinted,
  controlsID,
  onToggle
}: {
  count: number
  expanded: boolean
  /** The thread's group resolved a colour, so the closed chip takes its wash. */
  tinted: boolean
  controlsID: string
  onToggle: () => void
}): React.JSX.Element {
  const countLabel = label(count === 1 ? 'threads.childCountOne' : 'threads.childCount', { count })
  const name = label(expanded ? 'threads.groupExpanded' : 'threads.groupCollapsed', {
    threads: countLabel
  })
  return (
    <div
      className={cn(
        'group relative flex h-6 shrink-0 items-center',
        expanded ? 'text-foreground' : 'text-muted-foreground'
      )}
    >
      <span aria-hidden="true" className={cn(TAB_SHELL, groupChipShell(expanded, tinted))} />
      <button
        type="button"
        role="tab"
        data-chip="group"
        aria-selected={expanded}
        aria-controls={controlsID}
        aria-label={name}
        tabIndex={-1}
        className={cn(
          TAB_FACE,
          'justify-center gap-0.5',
          expanded ? 'font-medium' : 'group-hover:text-foreground',
          insetRing
        )}
        onClick={onToggle}
      >
        {tinted ? (
          <span
            aria-hidden="true"
            className={cn('size-1.5 shrink-0 rounded-full', GROUP_COLOR_DOT)}
          />
        ) : null}
        <span className="shrink-0 tabular-nums">{countLabel}</span>
        <ChevronRightIcon
          aria-hidden="true"
          className={cn(CHIP_CHEVRON, expanded && 'rotate-90')}
        />
      </button>
    </div>
  )
}

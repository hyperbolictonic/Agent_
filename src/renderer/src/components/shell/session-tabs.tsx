import { useEffect, useRef, useState } from 'react'
import { ArrowLeftIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { groupColorStyle } from '@/components/tools/terminal-group-colors'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { sessionAncestorIDs, sessionDescendantIDs } from '@/stores/session-ancestors'
import { useSessionTabsStore } from '@/stores/session-tabs-store'
import { GroupChip, TabChip } from './session-chip'

/**
 * The nesting depth through the raw parent links, so a surviving child still
 * reads as level 1 after its parent was deleted from the list.
 */
function lineageDepth(sessions: SessionSummary[], sessionID: string): number {
  const byID = new Map(sessions.map((session) => [session.id, session]))
  const seen = new Set<string>([sessionID])
  let depth = 0
  let parentID = byID.get(sessionID)?.parentID
  while (parentID && !seen.has(parentID)) {
    seen.add(parentID)
    depth += 1
    parentID = byID.get(parentID)?.parentID
  }
  return depth
}

/**
 * Roving focus across the chips: arrows wrap, Home and End jump. Enter and Space
 * need no handling here because every chip is a button and fires its click for
 * them. Only a key press that starts on a chip moves focus.
 */
function handleChipKeys(event: React.KeyboardEvent<HTMLDivElement>): void {
  const current = (event.target as HTMLElement).closest<HTMLElement>('[data-chip]')
  if (!current) return
  const chips = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-chip]'))
  const index = chips.indexOf(current)
  if (index < 0) return
  let next: HTMLElement | undefined
  if (event.key === 'ArrowRight') next = chips[(index + 1) % chips.length]
  else if (event.key === 'ArrowLeft') next = chips[(index - 1 + chips.length) % chips.length]
  else if (event.key === 'Home') next = chips[0]
  else if (event.key === 'End') next = chips[chips.length - 1]
  else return
  event.preventDefault()
  if (!next || next === current) return
  next.focus()
  next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

/**
 * The Back control at the strip's left edge: it returns to the turn that spawned
 * this thread. When the parent is no longer listed the control stays disabled,
 * with its explanation on the wrapper because a disabled button takes no hover.
 */
function BackToParent({
  parent,
  onBack
}: {
  parent?: SessionSummary
  onBack: () => void
}): React.JSX.Element {
  const name = parent
    ? label('threads.back', { title: parent.title })
    : label('threads.parentUnavailable')
  return (
    <span className="relative z-10 me-1 inline-flex shrink-0" title={name}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={name}
        aria-disabled={!parent}
        className={parent ? undefined : 'opacity-50'}
        onClick={onBack}
      >
        <ArrowLeftIcon />
      </Button>
    </span>
  )
}

/**
 * The colour a thread group is drawn in: its root session's agent colour. The
 * group has no colour of its own, so the agent that owns the conversation
 * supplies it; a bot the list no longer holds leaves the chips untinted.
 */
function groupColorOf(sessions: SessionSummary[], bots: Bot[], rootID: string): string | null {
  const root = sessions.find((session) => session.id === rootID)
  const color = root ? bots.find((bot) => bot.id === root.botID)?.color : undefined
  return color ?? null
}

/** The chips to draw: the thread's root, its group chip, and the threads held. */
interface ChipList {
  sessions: SessionSummary[]
  bots: Bot[]
  rootID: string
  childIDs: string[]
  expanded: boolean
  controlsID: string
  activeID: string
  onSelect: (sessionID: string) => void
  onToggle: () => void
}

/** The mapped chips, kept separate so the strip shell stays small. */
function ChipItems({
  sessions,
  bots,
  rootID,
  childIDs,
  expanded,
  controlsID,
  activeID,
  tinted,
  onSelect,
  onToggle
}: ChipList & { tinted: boolean }): React.JSX.Element | null {
  const root = sessions.find((session) => session.id === rootID)
  if (!root) return null

  return (
    <>
      <TabChip
        session={root}
        bots={bots}
        main
        active={activeID === rootID}
        depth={0}
        onSelect={() => onSelect(rootID)}
      />
      {childIDs.length > 0 ? (
        <GroupChip
          count={childIDs.length}
          expanded={expanded}
          tinted={tinted}
          controlsID={controlsID}
          onToggle={onToggle}
        />
      ) : null}
      <div id={controlsID} className="flex h-full items-center gap-0.5">
        {childIDs.map((id) => {
          const session = sessions.find((candidate) => candidate.id === id)
          if (!session) return null
          return (
            <TabChip
              key={id}
              session={session}
              bots={bots}
              main={false}
              active={activeID === id}
              depth={lineageDepth(sessions, id)}
              compact={!expanded}
              tinted={tinted}
              onSelect={() => onSelect(id)}
            />
          )
        })}
      </div>
    </>
  )
}

/** Keep the selected session chip visible when the thread or the selection changes. */
function useChipScrolling(
  activeSessionID: string | null,
  chipKey: string,
  scrollRef: React.RefObject<HTMLDivElement | null>
): void {
  useEffect(() => {
    if (!activeSessionID) return
    scrollRef.current
      ?.querySelector<HTMLElement>('[data-chip="session"][aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeSessionID, chipKey, scrollRef])
}

/** The parent the Back control returns to, and whether it is still listed. */
interface StripBack {
  parentID: string | null
  parent?: SessionSummary
  onBack: () => void
}

/**
 * The strip row: the hairline the active chip merges into, the Back control, and
 * the scrolling tablist. The scroller is the container queries measure, so a
 * narrow column condenses titles to initials without any script. The thread
 * group's colour anchors `--group-color` here, where every chip can inherit it.
 */
function TabStrip({
  back,
  scrollRef,
  ...chips
}: {
  back: StripBack
  scrollRef: React.RefObject<HTMLDivElement | null>
} & ChipList): React.JSX.Element {
  const groupColor = groupColorOf(chips.sessions, chips.bots, chips.rootID)
  return (
    <div className="relative flex h-8 shrink-0 items-center px-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border/60"
      />
      {back.parentID ? <BackToParent parent={back.parent} onBack={back.onBack} /> : null}
      <div
        ref={scrollRef}
        className="@container relative z-10 flex h-full min-w-0 flex-1 items-end overflow-x-auto px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div
          role="tablist"
          aria-orientation="horizontal"
          aria-label={label('threads.tabList')}
          className="flex h-full w-max items-end gap-0.5"
          style={groupColor ? groupColorStyle(groupColor) : undefined}
          onKeyDown={handleChipKeys}
        >
          <ChipItems {...chips} tinted={groupColor !== null} />
        </div>
      </div>
    </div>
  )
}

/**
 * The thread the active session belongs to: its root chip, a group chip with the
 * thread count, and the threads themselves. The chips are derived from the
 * session list, so opening a session is all it takes to see its thread. A lone
 * session with no parent and no threads hides the strip.
 *
 * @affordance session.tabs - Switch between a conversation and its threads.
 */
export function SessionTabs(): React.JSX.Element | null {
  const sessions = useAppStore((state) => state.sessions)
  const bots = useAppStore((state) => state.bots)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const selectSession = useAppStore((state) => state.selectSession)
  const requestAnchor = useSessionTabsStore((state) => state.requestAnchor)
  const cancelAnchor = useSessionTabsStore((state) => state.cancelAnchor)
  const scrollRef = useRef<HTMLDivElement>(null)
  // The thread the user condensed, if any; null means its threads show titles.
  const [collapsedRootID, setCollapsedRootID] = useState<string | null>(null)

  const session = activeSessionID ? sessions.find((item) => item.id === activeSessionID) : undefined
  const rootID = activeSessionID
    ? (sessionAncestorIDs(sessions, activeSessionID)[0] ?? activeSessionID)
    : null
  const childIDs = rootID ? sessionDescendantIDs(sessions, rootID) : []
  const parentID = session?.parentID ?? null
  const parent = parentID ? sessions.find((item) => item.id === parentID) : undefined
  // A condense belongs to one thread and is forgotten when the strip moves on,
  // and a selected thread always shows expanded, so its own chip stays legible.
  // Adjusted during render, like the config panel above, because both resets
  // follow from the current ids rather than from an event.
  const descendantActive = activeSessionID !== null && activeSessionID !== rootID
  if (collapsedRootID !== null && (collapsedRootID !== rootID || descendantActive)) {
    setCollapsedRootID(null)
  }
  const expanded = collapsedRootID === null
  const chipKey = [rootID, ...childIDs].join('\n')

  useChipScrolling(activeSessionID, chipKey, scrollRef)

  if (!activeSessionID || !rootID || !session || (parentID === null && childIDs.length === 0)) {
    return null
  }

  // Switching chips abandons whatever Back reveal was pending, as before.
  const selectChip = (id: string): void => {
    if (id === activeSessionID) return
    cancelAnchor()
    void selectSession(id)
  }

  // Follow the parent chip once the switch has happened, and let the chat pane
  // find the spawning turn; a request queued here is what it waits on.
  const backToParent = (): void => {
    if (!parent) return
    requestAnchor(parent.id, activeSessionID)
    void selectSession(parent.id)
  }

  // Condensing never hides a thread, but it does move the selection to the root
  // when a thread is open: that keeps the selected chip visible. It is a plain
  // selection, not a Back reveal, so nothing is queued for the chat pane.
  const toggleGroup = (): void => {
    if (!expanded) {
      setCollapsedRootID(null)
      return
    }
    setCollapsedRootID(rootID)
    if (activeSessionID !== rootID) void selectSession(rootID)
  }

  return (
    <TabStrip
      back={{ parentID, parent, onBack: backToParent }}
      scrollRef={scrollRef}
      sessions={sessions}
      bots={bots}
      rootID={rootID}
      childIDs={childIDs}
      expanded={expanded}
      controlsID={`session-thread-chips-${rootID}`}
      activeID={activeSessionID}
      onSelect={selectChip}
      onToggle={toggleGroup}
    />
  )
}

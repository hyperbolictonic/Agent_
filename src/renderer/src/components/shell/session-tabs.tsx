import { useEffect, useRef } from 'react'
import { ArrowLeftIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { insetRing } from '@/components/tools/terminal-focus'
import { Button } from '@/components/ui/button'
import {
  TAB_CLOSE,
  TAB_CLOSE_IDLE,
  TAB_FACE,
  TAB_SHELL,
  tabShellTint
} from '@/components/ui/tab-shell'
import { useAppStore } from '@/stores/app-store'
import {
  tabsForSession,
  useSessionTabsStore,
  type SessionTabGroups
} from '@/stores/session-tabs-store'

/** The full screen-reader name for a tab, with agent and true nesting depth. */
function tabName(session: SessionSummary, bots: Bot[], main: boolean, depth: number): string {
  if (main) return label('threads.mainTab', { title: session.title })
  const agent =
    session.agent ||
    bots.find((bot) => bot.id === session.botID)?.name ||
    label('sessions.unknownAgent')
  return label('threads.childTab', { title: session.title, agent, depth })
}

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
 * Roving focus across the tabs: arrows wrap, Home and End jump. Enter and Space
 * need no handling here because each tab is a button and fires its click for
 * them. Only a key press that starts on a tab moves focus.
 */
function handleTabKeys(event: React.KeyboardEvent<HTMLDivElement>): void {
  const current = (event.target as HTMLElement).closest<HTMLElement>('[role="tab"]')
  if (!current) return
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'))
  const index = tabs.indexOf(current)
  if (index < 0) return
  let next: HTMLElement | undefined
  if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length]
  else if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length]
  else if (event.key === 'Home') next = tabs[0]
  else if (event.key === 'End') next = tabs[tabs.length - 1]
  else return
  event.preventDefault()
  if (!next || next === current) return
  next.focus()
  next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

/**
 * One tab plus its close control, drawn as a physical tab: the shell behind, the
 * button face on top. The close button is a sibling of the tab, never nested
 * inside it, so activating one never activates the other.
 */
function SessionTab({
  session,
  bots,
  main,
  active,
  depth,
  onSelect,
  onClose,
  onRef
}: {
  session: SessionSummary
  bots: Bot[]
  main: boolean
  active: boolean
  depth: number
  onSelect: () => void
  onClose: () => void
  onRef: (node: HTMLButtonElement | null) => void
}): React.JSX.Element {
  const closeLabel = label('threads.closeTab', { title: session.title })
  return (
    <div
      className={cn(
        'group relative flex h-6 min-w-20 max-w-48 shrink-0 items-center',
        active ? 'text-foreground' : 'text-muted-foreground'
      )}
    >
      <span aria-hidden="true" className={cn(TAB_SHELL, tabShellTint({ active, merged: true }))} />
      <button
        type="button"
        role="tab"
        aria-selected={active}
        aria-label={tabName(session, bots, main, depth)}
        tabIndex={active ? 0 : -1}
        ref={onRef}
        className={cn(
          TAB_FACE,
          'justify-center',
          main && 'px-2',
          active ? 'font-medium' : 'group-hover:text-foreground',
          insetRing
        )}
        onClick={onSelect}
        onKeyDown={(event) => {
          if (event.key !== 'Delete' || main) return
          event.preventDefault()
          onClose()
        }}
      >
        <span className="truncate">{session.title}</span>
      </button>
      {main ? null : (
        <button
          type="button"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={onClose}
          className={cn(
            TAB_CLOSE,
            !active &&
              cn(
                TAB_CLOSE_IDLE,
                'group-focus-within:pointer-events-auto group-focus-within:opacity-100'
              ),
            insetRing
          )}
        >
          <XIcon aria-hidden="true" className="size-3" />
        </button>
      )}
    </div>
  )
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

/** The tabs to draw, and what pressing or closing one does. */
interface TabList {
  ids: string[]
  sessions: SessionSummary[]
  bots: Bot[]
  activeID: string
  tabRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onSelect: (sessionID: string) => void
  onClose: (sessionID: string) => void
}

/** The mapped tabs, kept separate so the strip shell stays small. */
function TabItems({
  ids,
  sessions,
  bots,
  activeID,
  tabRefs,
  onSelect,
  onClose
}: TabList): React.JSX.Element {
  return (
    <>
      {ids.map((id, index) => {
        const item = sessions.find((candidate) => candidate.id === id)
        if (!item) return null
        return (
          <SessionTab
            key={id}
            session={item}
            bots={bots}
            main={index === 0}
            active={id === activeID}
            depth={lineageDepth(sessions, id)}
            onSelect={() => onSelect(id)}
            onClose={() => onClose(id)}
            onRef={(node) => {
              if (node) tabRefs.current.set(id, node)
              else tabRefs.current.delete(id)
            }}
          />
        )
      })}
    </>
  )
}

/** Keep the selected tab visible, and restore tab focus after a close. */
function useTabScrolling(
  activeSessionID: string | null,
  order: string,
  groups: SessionTabGroups,
  scrollRef: React.RefObject<HTMLDivElement | null>,
  focusRef: React.RefObject<string | null>,
  tabRefs: React.RefObject<Map<string, HTMLButtonElement>>
): void {
  useEffect(() => {
    if (!activeSessionID) return
    const selected = scrollRef.current?.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]'
    )
    selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeSessionID, order, scrollRef])

  // A closed tab takes its close button with it; move focus to the tab that
  // inherited the selection rather than dropping it on the document.
  useEffect(() => {
    const id = focusRef.current
    if (!id) return
    focusRef.current = null
    tabRefs.current.get(id)?.focus()
  }, [groups, activeSessionID, focusRef, tabRefs])
}

/** The parent the Back control returns to, and whether it is still listed. */
interface StripBack {
  parentID: string | null
  parent?: SessionSummary
  onBack: () => void
}

/**
 * The strip row: the hairline the active tab merges into, the Back control, and
 * the scrolling tablist.
 */
function TabStrip({
  back,
  scrollRef,
  ...tabs
}: {
  back: StripBack
  scrollRef: React.RefObject<HTMLDivElement | null>
} & TabList): React.JSX.Element {
  return (
    <div className="relative flex h-8 shrink-0 items-center px-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border/60"
      />
      {back.parentID ? <BackToParent parent={back.parent} onBack={back.onBack} /> : null}
      <div
        ref={scrollRef}
        className="relative z-10 flex h-full min-w-0 items-end overflow-x-auto px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div
          role="tablist"
          aria-orientation="horizontal"
          aria-label={label('threads.tabList')}
          className="flex h-full w-max items-end gap-0.5"
          onKeyDown={handleTabKeys}
        >
          <TabItems {...tabs} />
        </div>
      </div>
    </div>
  )
}

/**
 * The open conversations in the active workspace, main tab first. A lone main
 * tab with no parent hides the strip, so a normal session looks unchanged.
 *
 * @affordance session.tabs - Switch between a conversation and its threads.
 */
export function SessionTabs(): React.JSX.Element | null {
  const sessions = useAppStore((state) => state.sessions)
  const bots = useAppStore((state) => state.bots)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const selectSession = useAppStore((state) => state.selectSession)
  const groups = useSessionTabsStore((state) => state.groups)
  const close = useSessionTabsStore((state) => state.close)
  const requestAnchor = useSessionTabsStore((state) => state.requestAnchor)
  const cancelAnchor = useSessionTabsStore((state) => state.cancelAnchor)
  const tabRefs = useRef(new Map<string, HTMLButtonElement>())
  const scrollRef = useRef<HTMLDivElement>(null)
  const focusRef = useRef<string | null>(null)

  const session = activeSessionID ? sessions.find((item) => item.id === activeSessionID) : undefined
  const ids = activeSessionID ? tabsForSession(groups, sessions, activeSessionID) : []
  const parentID = session?.parentID ?? null
  const parent = parentID ? sessions.find((item) => item.id === parentID) : undefined
  const order = ids.join('\n')

  useTabScrolling(activeSessionID, order, groups, scrollRef, focusRef, tabRefs)

  if (!activeSessionID || !session || (ids.length <= 1 && parentID === null)) return null

  // Switching tabs abandons whatever Back reveal was pending, as before.
  const selectTab = (id: string): void => {
    if (id === activeSessionID) return
    cancelAnchor()
    void selectSession(id)
  }

  const closeTab = (id: string): void => {
    const index = ids.indexOf(id)
    if (index <= 0) return
    const next = ids[index - 1]
    focusRef.current = next
    close(id)
    if (id === activeSessionID) void selectSession(next)
  }

  // Follow the parent tab once the switch has happened, and let the chat pane
  // find the spawning turn; a request queued here is what it waits on.
  const backToParent = (): void => {
    if (!parent || !activeSessionID) return
    requestAnchor(parent.id, activeSessionID)
    focusRef.current = parent.id
    void selectSession(parent.id)
  }

  return (
    <TabStrip
      back={{ parentID, parent, onBack: backToParent }}
      scrollRef={scrollRef}
      ids={ids}
      sessions={sessions}
      bots={bots}
      activeID={activeSessionID}
      tabRefs={tabRefs}
      onSelect={selectTab}
      onClose={closeTab}
    />
  )
}

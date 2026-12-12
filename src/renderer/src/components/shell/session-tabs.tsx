import { useEffect, useRef } from 'react'
import { ArrowLeftIcon, XIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
 * One tab plus its close control. The close button is a sibling of the tab,
 * never nested inside it, so activating one never activates the other.
 */
function SessionTab({
  session,
  bots,
  main,
  depth,
  onClose,
  onRef
}: {
  session: SessionSummary
  bots: Bot[]
  main: boolean
  depth: number
  onClose: () => void
  onRef: (node: HTMLButtonElement | null) => void
}): React.JSX.Element {
  const closeLabel = label('threads.closeTab', { title: session.title })
  return (
    <div className="flex min-w-0 items-center">
      <TabsTrigger
        value={session.id}
        aria-label={tabName(session, bots, main, depth)}
        ref={onRef}
        // Keep the line indicator inside the 32px strip instead of hanging
        // below it where the scroll box would clip it.
        className="max-w-56 flex-none group-data-horizontal/tabs:data-active:after:bottom-0"
        onKeyDown={(event) => {
          if (event.key !== 'Delete' || main) return
          event.preventDefault()
          onClose()
        }}
      >
        <span className="truncate">{session.title}</span>
      </TabsTrigger>
      {main ? null : (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={onClose}
        >
          <XIcon />
        </Button>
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

/** The mapped tabs, kept separate so the strip shell stays small. */
function TabItems({
  ids,
  sessions,
  bots,
  tabRefs,
  onClose
}: {
  ids: string[]
  sessions: SessionSummary[]
  bots: Bot[]
  tabRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onClose: (sessionID: string) => void
}): React.JSX.Element {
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
            depth={lineageDepth(sessions, id)}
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

/**
 * The open conversations in the active workspace, main tab first. A lone main
 * tab with no parent hides the strip, so a normal session looks unchanged.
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
    <div className="relative flex h-8 shrink-0 items-center px-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border/60"
      />
      {parentID ? <BackToParent parent={parent} onBack={backToParent} /> : null}
      <div
        ref={scrollRef}
        className="relative z-10 flex min-w-0 items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Tabs
          value={activeSessionID}
          onValueChange={(value) => {
            if (value === activeSessionID) return
            cancelAnchor()
            void selectSession(String(value))
          }}
          className="h-8 min-w-0"
        >
          <TabsList
            variant="line"
            aria-label={label('threads.tabList')}
            className="h-8 w-max justify-start"
          >
            <TabItems
              ids={ids}
              sessions={sessions}
              bots={bots}
              tabRefs={tabRefs}
              onClose={closeTab}
            />
          </TabsList>
        </Tabs>
      </div>
    </div>
  )
}

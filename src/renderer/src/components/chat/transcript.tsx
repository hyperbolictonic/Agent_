import type { Chat } from '../../../../shared/chat-types'
import { label } from '../../../../shared/labels'
import type { PendingMessage } from '../../../../shared/prompt-types'
import type { AgentOption, Bot, ChatTurn } from '../../../../shared/types'
import { SelectionQuote } from '@/components/common'
import { StatusMark } from '@/components/shell/status-mark'
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '@/components/ui/message-scroller'
import { PendingFollowUp } from './pending-follow-up'
import { TurnAnchorReveal } from './turn-anchor-reveal'
import { awaitingReply, groupTurns, type TurnGroup } from './turn-groups'
import { turnSpeaker } from './turn-speaker'
import { TurnView } from './turn-view'
import type { TurnAnchorTarget } from './use-turn-anchor'

/** The user message that opens the window a reply at `index` ran in. */
function lastUserBefore(turns: ChatTurn[], index: number): string | null {
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    if (turns[cursor].role === 'user') return turns[cursor].id
  }
  return null
}

/** The user message that closes that window, when one follows. */
function nextUserAfter(turns: ChatTurn[], index: number): string | null {
  for (let cursor = index + 1; cursor < turns.length; cursor += 1) {
    if (turns[cursor].role === 'user') return turns[cursor].id
  }
  return null
}

/** Every file the group's replies touched, in the order the replies named them. */
function groupPaths(group: TurnGroup): string[] {
  const paths = new Set<string>()
  for (const turn of group.turns) {
    for (const path of turn.snapshot?.files ?? []) paths.add(path)
  }
  return [...paths]
}

/**
 * The quiet working row shown while a reply is owed: no bubble, avatar or
 * timestamp, and one status for assistive tech.
 */
function WorkingRow(): React.JSX.Element {
  return (
    <div className="flex px-1">
      <StatusMark running text={label('chat.working')} />
    </div>
  )
}

/**
 * A resize strip covers each edge of this column, so the viewport stops short of
 * both: a scrollbar or a line of text under a drag handle is something nobody can
 * grab or click.
 */
const VIEWPORT_INSET = 'ms-2.5 w-[calc(100%-1.25rem)]'

/** Delivered bubbles, then the working row, then the undelivered follow-ups. */
function TranscriptItems({
  turns,
  groups,
  followUps,
  working,
  onSteer
}: {
  turns: ChatTurn[]
  groups: TurnGroup[]
  followUps: PendingMessage[]
  working: boolean
  onSteer: (id: string) => void | Promise<void>
}): React.JSX.Element {
  return (
    <>
      {groups.map((group, index) => {
        const first = group.turns[0].id
        // OpenCode diffs between user messages, so a group's window is
        // bracketed by the user turn before it and the one after.
        const paths = groupPaths(group)
        const from = paths.length > 0 ? lastUserBefore(turns, group.start) : null
        const last = group.start + group.turns.length - 1
        const to = paths.length > 0 ? nextUserAfter(turns, last) : null
        const changes = from ? { from, ...(to ? { to } : {}), paths } : undefined
        return (
          <MessageScrollerItem
            key={first}
            messageId={first}
            data-turn-id={first}
            role="listitem"
            scrollAnchor={index === groups.length - 1 && !working && followUps.length === 0}
          >
            <TurnView turns={group.turns} speaker={group.speaker} changes={changes} />
          </MessageScrollerItem>
        )
      })}
      {working ? (
        <MessageScrollerItem
          key="working"
          messageId="working"
          role="listitem"
          scrollAnchor={followUps.length === 0}
        >
          <WorkingRow />
        </MessageScrollerItem>
      ) : null}
      {followUps.map((item, index) => (
        <MessageScrollerItem
          key={item.id}
          messageId={item.id}
          role="listitem"
          aria-label={label('chat.followUp.pending')}
          scrollAnchor={index === followUps.length - 1}
        >
          <PendingFollowUp pending={item} onSteer={onSteer} />
        </MessageScrollerItem>
      ))}
    </>
  )
}

/**
 * When to use: render one session's transcript, with the speaker headers, reply
 * diffs and the reveal that a Back-to-parent request scrolls through. Replies
 * from one speaker share a bubble; every turn still carries `data-turn-id` so
 * the reveal can address it in the DOM. Undelivered follow-ups follow the
 * delivered turns below the working row, oldest first, and only the last row
 * anchors the scroll.
 */
export function Transcript({
  turns,
  chat,
  bots,
  agents,
  sessionBotID,
  anchor,
  pending,
  running,
  onSteer
}: {
  turns: ChatTurn[]
  chat?: Chat
  bots: Bot[]
  agents: AgentOption[]
  sessionBotID?: string
  anchor: TurnAnchorTarget | null
  /** Undelivered follow-ups for this session, oldest first. */
  pending: PendingMessage[]
  /** Whether the session is running, which shows the working row while a reply is owed. */
  running: boolean
  /** Redirect one queued follow-up into the running turn. */
  onSteer: (id: string) => void | Promise<void>
}): React.JSX.Element {
  const groups = groupTurns(turns, (turn) =>
    turnSpeaker(turn, { chat, bots, agents, sessionBotID })
  )
  // A follow-up already delivered into the transcript is the turn, not a pending row.
  const delivered = new Set(turns.map((turn) => turn.id))
  const followUps = pending.filter((item) => !delivered.has(item.id))
  const working = running && awaitingReply(turns)
  return (
    <div className="pane-fill">
      <SelectionQuote
        name={chat?.name ?? bots.find((bot) => bot.id === sessionBotID)?.name ?? 'this session'}
      >
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <TurnAnchorReveal anchor={anchor} />
          <MessageScroller>
            <MessageScrollerViewport className={VIEWPORT_INSET}>
              <MessageScrollerContent role="list" className="mx-auto w-full max-w-3xl px-4 py-6">
                <TranscriptItems
                  turns={turns}
                  groups={groups}
                  followUps={followUps}
                  working={working}
                  onSteer={onSteer}
                />
              </MessageScrollerContent>
            </MessageScrollerViewport>
          </MessageScroller>
        </MessageScrollerProvider>
      </SelectionQuote>
    </div>
  )
}

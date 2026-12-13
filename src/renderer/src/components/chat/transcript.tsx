import type { Chat } from '../../../../shared/chat-types'
import type { AgentOption, Bot, ChatTurn } from '../../../../shared/types'
import { SelectionQuote } from '@/components/common'
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '@/components/ui/message-scroller'
import { TurnAnchorReveal } from './turn-anchor-reveal'
import { groupTurns, type TurnGroup } from './turn-groups'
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
 * A resize strip covers each edge of this column, so the viewport stops short of
 * both: a scrollbar or a line of text under a drag handle is something nobody can
 * grab or click.
 */
const VIEWPORT_INSET = 'ms-2.5 w-[calc(100%-1.25rem)]'

/**
 * When to use: render one session's transcript, with the speaker headers, reply
 * diffs and the reveal that a Back-to-parent request scrolls through. Replies
 * from one speaker share a bubble; every turn still carries `data-turn-id` so
 * the reveal can address it in the DOM.
 */
export function Transcript({
  turns,
  chat,
  bots,
  agents,
  sessionBotID,
  anchor
}: {
  turns: ChatTurn[]
  chat?: Chat
  bots: Bot[]
  agents: AgentOption[]
  sessionBotID?: string
  anchor: TurnAnchorTarget | null
}): React.JSX.Element {
  const groups = groupTurns(turns, (turn) =>
    turnSpeaker(turn, { chat, bots, agents, sessionBotID })
  )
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
                      scrollAnchor={index === groups.length - 1}
                    >
                      <TurnView turns={group.turns} speaker={group.speaker} changes={changes} />
                    </MessageScrollerItem>
                  )
                })}
              </MessageScrollerContent>
            </MessageScrollerViewport>
          </MessageScroller>
        </MessageScrollerProvider>
      </SelectionQuote>
    </div>
  )
}

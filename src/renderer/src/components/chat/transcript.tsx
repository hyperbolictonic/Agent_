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

/**
 * A resize strip covers each edge of this column, so the viewport stops short of
 * both: a scrollbar or a line of text under a drag handle is something nobody can
 * grab or click.
 */
const VIEWPORT_INSET = 'ms-2.5 w-[calc(100%-1.25rem)]'

/**
 * When to use: render one session's transcript, with the speaker headers, reply
 * diffs and the reveal that a Back-to-parent request scrolls through. Each turn
 * carries `data-turn-id` so the reveal can address it in the DOM.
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
                {turns.map((turn, index) => {
                  const speaker = turnSpeaker(turn, { chat, bots, agents, sessionBotID })
                  const previous = index > 0 ? turns[index - 1] : undefined
                  const previousSpeaker =
                    previous && previous.role === 'assistant'
                      ? turnSpeaker(previous, { chat, bots, agents, sessionBotID })
                      : undefined
                  const showHeader = !previousSpeaker || previousSpeaker.key !== speaker?.key
                  // OpenCode diffs between user messages, so a reply's window is
                  // bracketed by the user turn before it and the one after.
                  const paths = turn.snapshot?.files ?? []
                  const from = paths.length > 0 ? lastUserBefore(turns, index) : null
                  const to = paths.length > 0 ? nextUserAfter(turns, index) : null
                  const changes = from ? { from, ...(to ? { to } : {}), paths } : undefined
                  return (
                    <MessageScrollerItem
                      key={turn.id}
                      messageId={turn.id}
                      data-turn-id={turn.id}
                      role="listitem"
                      scrollAnchor={index === turns.length - 1}
                    >
                      <TurnView
                        turn={turn}
                        speaker={speaker}
                        showHeader={showHeader}
                        changes={changes}
                      />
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

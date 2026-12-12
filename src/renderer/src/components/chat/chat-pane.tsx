import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Chat } from '../../../../shared/chat-types'
import type { ChatTurn } from '../../../../shared/types'
import { SelectionQuote } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '@/components/ui/message-scroller'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useActiveSession, useActiveTurns } from '@/hooks/use-active-session'
import type { AgentOption, Bot } from '../../../../shared/types'
import { ApprovalCard } from './approval-card'
import { Composer } from './composer'
import { turnSpeaker } from './turn-speaker'
import { TurnView } from './turn-view'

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

function ChatBody({
  activeSessionID,
  turns,
  chat,
  bots,
  agents,
  sessionBotID,
  onNewSession
}: {
  activeSessionID: string | null
  turns: ChatTurn[]
  chat?: Chat
  bots: Bot[]
  agents: AgentOption[]
  sessionBotID?: string
  onNewSession: () => void
}): React.JSX.Element {
  if (!activeSessionID) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Empty className="max-w-md">
          <EmptyHeader>
            <EmptyMedia>
              <img src="brand/mascot.png" alt="" className="size-28" />
            </EmptyMedia>
            <EmptyTitle>{label('chat.empty.title')}</EmptyTitle>
            <EmptyDescription>{label('chat.empty.description')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={onNewSession}>{label('sessions.new')}</Button>
          </EmptyContent>
        </Empty>
      </div>
    )
  }

  if (turns.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-md text-center">
          <h2 className="text-lg font-medium">What should we work on?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ask a question, start a task, or drop in a file path.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="pane-fill">
      <SelectionQuote
        name={chat?.name ?? bots.find((bot) => bot.id === sessionBotID)?.name ?? 'this session'}
      >
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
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

/**
 * Render the active session's turns and the composer. The transcript dims while
 * the session settings panel is open so the panel reads as the focused task.
 * @primitive Chat transcript, approvals, and composer, hosted by the session view.
 */
export function ChatPane({ dimmed }: { dimmed?: boolean }): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const session = useActiveSession()
  const visibleTurns = useActiveTurns()
  const approvals = useAppStore((state) => state.approvals)
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const resolveApproval = useAppStore((state) => state.resolveApproval)
  const pending = Object.values(approvals).filter(
    (approval) => approval.sessionID === activeSessionID
  )
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col transition-[filter] duration-200 ease-out',
          dimmed ? 'blur-[1.5px]' : 'blur-[0px]'
        )}
      >
        <ChatBody
          activeSessionID={activeSessionID}
          turns={visibleTurns}
          chat={chat}
          bots={bots}
          agents={agents}
          sessionBotID={session?.botID}
          onNewSession={() => setNewSessionOpen(true)}
        />
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {pending.length > 0 ? label('chat.approvalPending', { count: pending.length }) : ''}
      </p>

      {pending.length > 0 ? (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 pb-2">
          {pending.map((approval) => (
            <ApprovalCard
              key={approval.id}
              approval={approval}
              onReply={(decision) => void resolveApproval(approval.id, decision)}
            />
          ))}
        </div>
      ) : null}

      <Composer />
    </section>
  )
}

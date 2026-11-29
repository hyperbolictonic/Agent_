import { MessageSquareIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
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
import { useActiveTurns } from '@/hooks/use-active-session'
import { ApprovalCard } from './approval-card'
import { ChatParticipants } from './chat-participants'
import { Composer } from './composer'
import { TurnView } from './turn-view'

/** Render the active session's turns and the composer.  * @primitive Chat transcript, approvals, and composer, hosted by the session view.
 */
export function ChatPane(): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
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
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      {chat ? <ChatParticipants chat={chat} /> : null}
      {activeSessionID ? (
        visibleTurns.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="max-w-md text-center">
              <h2 className="text-lg font-medium">What should we work on?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Ask a question, start a task, or drop in a file path.
              </p>
            </div>
          </div>
        ) : (
          <div className="pane-fill">
            <MessageScrollerProvider autoScroll defaultScrollPosition="end">
              <MessageScroller>
                <MessageScrollerViewport>
                  <MessageScrollerContent className="mx-auto w-full max-w-3xl px-4 py-6">
                    {visibleTurns.map((turn, index) => (
                      <MessageScrollerItem
                        key={turn.id}
                        messageId={turn.id}
                        scrollAnchor={index === visibleTurns.length - 1}
                      >
                        <TurnView turn={turn} />
                      </MessageScrollerItem>
                    ))}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
              </MessageScroller>
            </MessageScrollerProvider>
          </div>
        )
      ) : (
        <div className="flex flex-1 items-center justify-center p-8">
          <Empty className="max-w-md">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareIcon />
              </EmptyMedia>
              <EmptyTitle>{label('chat.empty.title')}</EmptyTitle>
              <EmptyDescription>{label('chat.empty.description')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={() => setNewSessionOpen(true)}>{label('sessions.new')}</Button>
            </EmptyContent>
          </Empty>
        </div>
      )}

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

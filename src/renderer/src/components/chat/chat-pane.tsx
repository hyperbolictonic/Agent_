import { useCallback } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Chat } from '../../../../shared/chat-types'
import type { PendingMessage } from '../../../../shared/prompt-types'
import type { ChatTurn } from '../../../../shared/types'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useActiveSession, useActiveTurns } from '@/hooks/use-active-session'
import type { AgentOption, Bot } from '../../../../shared/types'
import { ApprovalCard } from './approval-card'
import { Composer } from './composer'
import { Transcript } from './transcript'
import { useTurnAnchor, type TurnAnchorTarget } from './use-turn-anchor'

const NO_PENDING: PendingMessage[] = []

function ChatBody({
  activeSessionID,
  turns,
  pending,
  running,
  onSteer,
  chat,
  bots,
  agents,
  sessionBotID,
  anchor,
  onNewSession
}: {
  activeSessionID: string | null
  turns: ChatTurn[]
  pending: PendingMessage[]
  running: boolean
  onSteer: (id: string) => void | Promise<void>
  chat?: Chat
  bots: Bot[]
  agents: AgentOption[]
  sessionBotID?: string
  anchor: TurnAnchorTarget | null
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

  // A running session or pending follow-ups can exist before turns have loaded;
  // keep the transcript mounted so its working row is not hidden by the intro.
  if (turns.length === 0 && !running && pending.length === 0) {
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
    <Transcript
      turns={turns}
      pending={pending}
      running={running}
      onSteer={onSteer}
      chat={chat}
      bots={bots}
      agents={agents}
      sessionBotID={sessionBotID}
      anchor={anchor}
    />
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
  const anchor = useTurnAnchor()
  const approvalPending = Object.values(approvals).filter(
    (approval) => approval.sessionID === activeSessionID
  )
  const inbox = useAppStore((state) =>
    state.activeSessionID ? state.inbox[state.activeSessionID] : undefined
  )
  const running = useAppStore((state) =>
    state.activeSessionID ? state.run[state.activeSessionID] === 'running' : false
  )
  const setInboxDelivery = useAppStore((state) => state.setInboxDelivery)
  const steer = useCallback(
    (id: string): Promise<void> =>
      activeSessionID ? setInboxDelivery(activeSessionID, id, 'steer') : Promise.resolve(),
    [activeSessionID, setInboxDelivery]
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
          pending={inbox ?? NO_PENDING}
          running={running}
          onSteer={steer}
          chat={chat}
          bots={bots}
          agents={agents}
          sessionBotID={session?.botID}
          anchor={anchor.target}
          onNewSession={() => setNewSessionOpen(true)}
        />
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {approvalPending.length > 0
          ? label('chat.approvalPending', { count: approvalPending.length })
          : ''}
      </p>

      <p role="status" aria-live="polite" className="sr-only">
        {anchor.announcement}
      </p>

      {approvalPending.length > 0 ? (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 pb-2">
          {approvalPending.map((approval) => (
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

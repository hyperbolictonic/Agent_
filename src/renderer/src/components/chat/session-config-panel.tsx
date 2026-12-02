import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Chat } from '../../../../shared/chat-types'
import { LabeledField } from '@/components/common'
import { AgentPicker } from '@/components/shell/agent-picker'
import { ModelPicker } from '@/components/shell/model-picker'
import { TeamCreateDialog } from '@/components/teams/team-create-dialog'
import { Button } from '@/components/ui/button'
import { useMountedAfter } from '@/hooks/use-mounted-after'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { ChatParticipants } from './chat-participants'

/** How long the panel takes to reach full height, in ms. */
const DURATION = 200
const MIN_HEIGHT = 176
const MAX_HEIGHT = 340
const ROW_HEIGHT = 48

/** The height a roster of `count` participants needs, inside the caps. */
function panelHeight(count: number, hasChat: boolean): number {
  if (!hasChat) return MIN_HEIGHT
  return Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, 120 + (count + 1) * ROW_HEIGHT))
}

function SaveTeamDialog({
  chat,
  open,
  onOpenChange
}: {
  chat: Chat
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  return (
    <TeamCreateDialog
      key={chat.id}
      open={open}
      onOpenChange={onOpenChange}
      seed={{
        name: chat.name.startsWith('Chat with ') ? chat.name.slice('Chat with '.length) : chat.name,
        brief: chat.brief,
        members: chat.participants.map((participant) => ({
          kind: participant.kind,
          id: participant.id,
          name: participant.name
        }))
      }}
      onCreated={() => onOpenChange(false)}
    />
  )
}

/** The controls inside the panel; only rendered once it is fully open. */
function SessionConfigContent(): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const [savingTeam, setSavingTeam] = useState(false)

  return (
    <div
      role="region"
      aria-label={label('chat.settings')}
      className="flex h-full gap-6 overflow-hidden border-b border-border/60 ps-6 pe-4 py-2"
    >
      <div className="flex w-56 shrink-0 flex-col gap-2">
        <LabeledField as="label" label={label('chat.agent')}>
          <AgentPicker />
        </LabeledField>
        <LabeledField as="label" label={label('chat.model')}>
          <ModelPicker />
        </LabeledField>
      </div>
      {chat ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ChatParticipants
            chat={chat}
            action={
              <Button variant="outline" size="xs" onClick={() => setSavingTeam(true)}>
                {label('chat.saveAsTeam')}
              </Button>
            }
          />
        </div>
      ) : (
        <p className="flex max-w-72 flex-1 items-center text-xs text-muted-foreground">
          {label('chat.settings.empty')}
        </p>
      )}
      {chat ? <SaveTeamDialog chat={chat} open={savingTeam} onOpenChange={setSavingTeam} /> : null}
    </div>
  )
}

/**
 * Session settings that grow out of the top bar and push the chat down.
 * @surface session.configure - Configure the active session's agent, model and participants.
 */
export function SessionConfigPanel({ open }: { open: boolean }): React.JSX.Element {
  const mounted = useMountedAfter(open, DURATION)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const count = useChatStore(
    (state) => state.chats.find((item) => item.sessionID === activeSessionID)?.participants.length
  )
  const height = panelHeight(count ?? 0, count !== undefined)

  return (
    <div
      id="session-config"
      data-slot="session-config"
      className="shrink-0 overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none"
      style={{ height: open ? height : 0 }}
    >
      {mounted ? <SessionConfigContent /> : null}
    </div>
  )
}

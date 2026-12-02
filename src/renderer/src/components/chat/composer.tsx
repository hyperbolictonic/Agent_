import { CircleStopIcon, SendIcon, XIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { ChatParticipant } from '../../../../shared/chat-types'
import { Grow } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useLinkStore } from '@/stores/link-store'
import { useProjectStore } from '@/stores/project-store'
import type { QuotedReply } from '@/stores/app-state'
import { ComposerError } from './composer-error'
import { ComposerHint } from './composer-hint'
import { LinkedSession } from './linked-session'
import { MentionMenu } from './mention-menu'
import {
  sessionCandidates,
  resolveSubmission,
  type SessionCandidate,
  type Submission
} from './session-candidates'
import { useComposerCommands } from './use-composer-commands'
import { useMentions } from './use-mentions'

function ComposerInput({
  disabled,
  running,
  placeholder,
  participants,
  sessions,
  quote,
  onSubmit,
  onStop
}: {
  disabled: boolean
  running: boolean
  placeholder: string
  participants: ChatParticipant[]
  sessions: SessionCandidate[]
  quote: QuotedReply | null
  onSubmit: (submission: Submission) => void
  onStop: () => void
}): React.JSX.Element {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const { text, caret, items, open, active, change, select, pick, keyDown, dismiss, reset } =
    useMentions(participants, sessions)
  const listID = 'mention-list'

  useEffect(() => {
    const element = textarea.current
    if (element && document.activeElement === element) element.setSelectionRange(caret, caret)
  }, [caret])

  const submit = (): void => {
    const value = text.trim()
    if (!value || disabled || running) return
    const quoted = quote ? `> ${quote.text.replace(/\n/g, '\n> ')}\n\n` : ''
    reset()
    onSubmit(resolveSubmission(`${quoted}${value}`, sessions))
    textarea.current?.focus()
  }

  return (
    <div className="relative">
      {open ? (
        <MentionMenu
          id={listID}
          items={items}
          active={active}
          onPick={(item) => {
            pick(item)
            textarea.current?.focus()
          }}
        />
      ) : null}

      <div className="flex items-end gap-2 rounded-xl border border-border/70 bg-card/40 p-2 focus-within:border-ring">
        <Textarea
          ref={textarea}
          data-slot="composer-input"
          value={text}
          disabled={disabled}
          placeholder={placeholder}
          rows={1}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listID : undefined}
          aria-activedescendant={open ? `${listID}-${active}` : undefined}
          className="max-h-40 min-h-9 resize-none border-0 bg-transparent px-2 py-2 shadow-none focus-visible:ring-0"
          onChange={(event) => change(event.target.value, event.target.selectionStart)}
          onKeyUp={(event) => {
            if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') {
              select(event.currentTarget.selectionStart)
            }
          }}
          onBlur={dismiss}
          onKeyDown={(event) => {
            if (keyDown(event)) return
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              submit()
            }
          }}
        />
        {running ? (
          <Button size="icon" variant="outline" aria-label="Stop" onClick={onStop}>
            <CircleStopIcon />
          </Button>
        ) : (
          <Button
            size="icon"
            aria-label="Send"
            disabled={disabled || !text.trim()}
            onClick={submit}
          >
            <SendIcon />
          </Button>
        )}
      </div>
    </div>
  )
}

/** The quoted reply above the input, with the way to drop it. */
function QuoteStrip({
  quote,
  onClear
}: {
  quote: QuotedReply
  onClear: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-start gap-2 rounded-md border-s-2 border-border bg-muted/40 px-2 py-1.5 text-xs">
      <Grow as="div">
        <p className="truncate font-medium text-foreground">
          {quote.source === 'selection' ? 'Quoting' : 'Replying to'} {quote.name}
        </p>
        <p className="line-clamp-2 text-muted-foreground">{quote.text}</p>
      </Grow>
      <button
        type="button"
        aria-label="Cancel quote"
        title="Cancel quote"
        onClick={onClear}
        className="rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  )
}

/** Capture a prompt and submit it to the active session, or to a `#session`. */
export function Composer(): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const sessions = useAppStore((state) => state.sessions)
  const running = useAppStore((state) =>
    state.activeSessionID ? state.run[state.activeSessionID] === 'running' : false
  )
  const error = useAppStore((state) => state.error)
  const send = useAppStore((state) => state.send)
  const sendToSession = useAppStore((state) => state.sendToSession)
  const interrupt = useAppStore((state) => state.interrupt)
  const selectSession = useAppStore((state) => state.selectSession)
  const clearError = useAppStore((state) => state.clearError)
  const quote = useAppStore((state) => state.quote)
  const clearQuote = useAppStore((state) => state.clearQuote)
  const link = useLinkStore((state) => (activeSessionID ? state.links[activeSessionID] : undefined))
  const setDelivery = useLinkStore((state) => state.setDelivery)
  const unlink = useLinkStore((state) => state.unlink)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const chats = useChatStore((state) => state.chats)
  const projects = useProjectStore((state) => state.projects)
  const targets = sessionCandidates({
    sessions,
    projects,
    chats,
    excludeID: activeSessionID ?? undefined,
    currentProjectID: chat?.projectID
  })
  const current = sessions.find((session) => session.id === activeSessionID)
  const runCommand = useComposerCommands(
    targets,
    current ? { id: current.id, title: current.title } : undefined
  )
  const submit = (submission: Submission): void => {
    if (submission.kind === 'session') {
      const delivery = link?.sessionID === submission.sessionID ? link.delivery : 'queue'
      void sendToSession(submission.sessionID, submission.text, delivery)
    } else if (submission.kind === 'command') runCommand(submission.name, submission.args)
    else void send(submission.text)
    clearQuote()
  }

  const activeQuote = quote && quote.sessionID === activeSessionID ? quote : null

  return (
    <div className="shrink-0 border-t border-border/60 bg-background px-4 py-3">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
        {error ? <ComposerError message={error} onDismiss={clearError} /> : null}

        {link ? (
          <LinkedSession
            link={link}
            onOpen={() => void selectSession(link.sessionID)}
            onDelivery={(delivery) => setDelivery(link.ownerID, delivery)}
            onUnlink={() => unlink(link.ownerID)}
          />
        ) : null}
        {activeQuote ? <QuoteStrip quote={activeQuote} onClear={clearQuote} /> : null}
        <ComposerInput
          key={activeSessionID ?? 'none'}
          disabled={!activeSessionID}
          running={running}
          placeholder={activeSessionID ? 'Ask anything' : 'Create a session to start'}
          participants={chat?.participants ?? []}
          sessions={targets}
          quote={activeQuote}
          onSubmit={submit}
          onStop={() => void interrupt()}
        />

        <ComposerHint mention={(chat?.participants.length ?? 0) > 0} session={targets.length > 0} />
      </div>
    </div>
  )
}

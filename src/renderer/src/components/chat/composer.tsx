import { CircleStopIcon, SendIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { ChatParticipant } from '../../../../shared/chat-types'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useLinkStore } from '@/stores/link-store'
import { useProjectStore } from '@/stores/project-store'
import { ComposerError } from './composer-error'
import { runComposerCommand } from './composer-commands'
import { ComposerHint } from './composer-hint'
import type { ComposerCommand } from './commands'
import { LinkedSession } from './linked-session'
import { MentionMenu } from './mention-menu'
import {
  sessionCandidates,
  resolveSubmission,
  type SessionCandidate,
  type Submission
} from './session-candidates'
import { useMentions } from './use-mentions'

function ComposerInput({
  disabled,
  running,
  placeholder,
  participants,
  sessions,
  onSubmit,
  onStop
}: {
  disabled: boolean
  running: boolean
  placeholder: string
  participants: ChatParticipant[]
  sessions: SessionCandidate[]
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
    reset()
    onSubmit(resolveSubmission(value, sessions))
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
  const renameSession = useAppStore((state) => state.renameSession)
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const selectSession = useAppStore((state) => state.selectSession)
  const clearError = useAppStore((state) => state.clearError)
  const link = useLinkStore((state) => (activeSessionID ? state.links[activeSessionID] : undefined))
  const setLink = useLinkStore((state) => state.link)
  const setDelivery = useLinkStore((state) => state.setDelivery)
  const forkLink = useLinkStore((state) => state.fork)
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

  const runCommand = (name: ComposerCommand, args: string): void =>
    runComposerCommand(name, args, {
      activeSessionID,
      targets,
      interrupt: () => void interrupt(),
      openNewSession: () => setNewSessionOpen(true),
      rename: (sessionID, title) => void renameSession(sessionID, title),
      send: (text) => void send(text),
      link: setLink,
      forkLinked: () => void forkLink(activeSessionID ?? '')
    })
  const submit = (submission: Submission): void => {
    if (submission.kind === 'session') {
      const delivery = link?.sessionID === submission.sessionID ? link.delivery : 'queue'
      void sendToSession(submission.sessionID, submission.text, delivery)
    } else if (submission.kind === 'command') runCommand(submission.name, submission.args)
    else void send(submission.text)
  }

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
        <ComposerInput
          key={activeSessionID ?? 'none'}
          disabled={!activeSessionID}
          running={running}
          placeholder={activeSessionID ? 'Ask anything' : 'Create a session to start'}
          participants={chat?.participants ?? []}
          sessions={targets}
          onSubmit={submit}
          onStop={() => void interrupt()}
        />

        <ComposerHint mention={(chat?.participants.length ?? 0) > 0} session={targets.length > 0} />
      </div>
    </div>
  )
}

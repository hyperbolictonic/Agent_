import { XIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { MessageDelivery, PromptFile } from '../../../../shared/prompt-types'
import { Grow } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useLinkStore, type LinkDelivery, type SessionLink } from '@/stores/link-store'
import { useProjectStore } from '@/stores/project-store'
import type { QuotedReply } from '@/stores/app-state'
import type { ComposerCommand } from './commands'
import { ComposerError } from './composer-error'
import { ComposerHint } from './composer-hint'
import { ComposerInput } from './composer-input'
import { LinkedSession } from './linked-session'
import { sessionCandidates, type Submission } from './session-candidates'
import { useComposerCommands } from './use-composer-commands'
import { useSpeakAs, type SpeakAs } from './use-speak-as'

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

/** The active session's quote; every other session keeps its own. */
function useSessionQuote(sessionID: string | null): QuotedReply | null {
  return useAppStore((state) => (sessionID ? (state.quotes[sessionID] ?? null) : null))
}

/** Error banner, linked-session bar and quote strip, in the order the composer stacks them. */
function ComposerBanners({
  error,
  link,
  quote,
  onDismissError,
  onOpenLink,
  onLinkDelivery,
  onUnlink,
  onClearQuote
}: {
  error: string | null
  link?: SessionLink
  quote: QuotedReply | null
  onDismissError: () => void
  onOpenLink: (sessionID: string) => void
  onLinkDelivery: (ownerID: string, delivery: LinkDelivery) => void
  onUnlink: (ownerID: string) => void
  onClearQuote: (sessionID: string) => void
}): React.JSX.Element {
  return (
    <>
      {error ? <ComposerError message={error} onDismiss={onDismissError} /> : null}
      {link ? (
        <LinkedSession
          link={link}
          onOpen={() => onOpenLink(link.sessionID)}
          onDelivery={(delivery) => onLinkDelivery(link.ownerID, delivery)}
          onUnlink={() => onUnlink(link.ownerID)}
        />
      ) : null}
      {quote ? <QuoteStrip quote={quote} onClear={() => onClearQuote(quote.sessionID)} /> : null}
    </>
  )
}

/** Route an accepted submission to another session, a local command, or Speak-as. */
function routeSubmission({
  submission,
  files,
  link,
  sendToSession,
  runCommand,
  speakAs
}: {
  submission: Submission
  files: PromptFile[]
  link?: SessionLink
  sendToSession: (sessionID: string, text: string, delivery?: MessageDelivery) => Promise<void>
  runCommand: (name: ComposerCommand, args: string) => void
  speakAs: SpeakAs
}): void {
  if (submission.kind === 'session') {
    const delivery = link?.sessionID === submission.sessionID ? link.delivery : 'queue'
    void sendToSession(submission.sessionID, submission.text, delivery)
  } else if (submission.kind === 'command') runCommand(submission.name, submission.args)
  else void speakAs.send(submission.text, files)
}

/** Capture a prompt and submit it to the active session, or to a `#session`. */
export function Composer(): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const sessions = useAppStore((state) => state.sessions)
  const running = useAppStore((state) =>
    state.activeSessionID ? state.run[state.activeSessionID] === 'running' : false
  )
  const error = useAppStore((state) => state.error)
  const sendToSession = useAppStore((state) => state.sendToSession)
  const interrupt = useAppStore((state) => state.interrupt)
  const selectSession = useAppStore((state) => state.selectSession)
  const clearError = useAppStore((state) => state.clearError)
  const clearQuote = useAppStore((state) => state.clearQuote)
  const activeQuote = useSessionQuote(activeSessionID)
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
  const speakAs = useSpeakAs()
  const submit = (submission: Submission, files: PromptFile[]): void => {
    routeSubmission({ submission, files, link, sendToSession, runCommand, speakAs })
    // The quote belongs to the session it was taken in, which is the active one;
    // a `#session` submit hands the text elsewhere but still consumes that quote.
    if (activeQuote) clearQuote(activeQuote.sessionID)
  }

  return (
    <div className="shrink-0 border-t border-border/60 bg-background px-4 py-3">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
        <ComposerBanners
          error={error}
          link={link}
          quote={activeQuote}
          onDismissError={clearError}
          onOpenLink={(sessionID) => void selectSession(sessionID)}
          onLinkDelivery={setDelivery}
          onUnlink={unlink}
          onClearQuote={clearQuote}
        />
        <ComposerInput
          key={activeSessionID ?? 'none'}
          sessionID={activeSessionID}
          disabled={!activeSessionID}
          running={running}
          placeholder={
            activeSessionID ? label('chat.prompt.empty') : label('chat.prompt.noSession')
          }
          participants={chat?.participants ?? []}
          sessions={targets}
          quote={activeQuote}
          speakAs={speakAs}
          onSubmit={submit}
          onStop={() => void interrupt()}
        />
        <ComposerHint
          mention={(chat?.participants.length ?? 0) > 0}
          session={targets.length > 0}
          running={running}
        />
      </div>
    </div>
  )
}

import { CircleStopIcon, PlusIcon, SendIcon } from 'lucide-react'
import { useEffect, useRef, type RefObject } from 'react'
import type { ChatParticipant } from '../../../../shared/chat-types'
import { label } from '../../../../shared/labels'
import type { PromptFile } from '../../../../shared/prompt-types'
import type { QuotedReply } from '@/stores/app-state'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAppStore } from '@/stores/app-store'
import { draftText, useDraftStore, type DraftAttachment } from '@/stores/draft-store'
import { toPromptFiles } from './attachments'
import { ComposerAttachments } from './composer-attachments'
import { SLASH_COMMANDS } from './commands'
import { MentionMenu } from './mention-menu'
import { resolveSubmission, type SessionCandidate, type Submission } from './session-candidates'
import { SpeakAsSelect } from './speak-as-select'
import { useAttachmentReader, useFileDrop, type DropHandlers } from './use-attachments'
import { useMentions, type Mentions } from './use-mentions'
import type { SpeakAs } from './use-speak-as'

const EMPTY_ATTACHMENTS: DraftAttachment[] = []
const MENTION_LIST_ID = 'mention-list'

/**
 * Composer text seeded from the session's draft and written back on every edit.
 * A restored draft keeps its caret at the end, not before the first word.
 */
function useComposerDraft(
  sessionID: string | null,
  participants: ChatParticipant[],
  sessions: SessionCandidate[],
  textarea: RefObject<HTMLTextAreaElement | null>
): Mentions {
  const draft = useDraftStore((state) => draftText(state.drafts, sessionID))
  const setDraft = useDraftStore((state) => state.setDraft)
  const mentions = useMentions(participants, sessions, SLASH_COMMANDS, {
    initial: draft,
    onChange: (value) => {
      if (sessionID) setDraft(sessionID, value)
    }
  })
  const caretAtMount = useRef(mentions.caret)

  useEffect(() => {
    textarea.current?.setSelectionRange(caretAtMount.current, caretAtMount.current)
  }, [textarea])

  return mentions
}

interface SubmitInput {
  text: string
  files: PromptFile[]
  blocked: boolean
  quote: QuotedReply | null
  sessions: SessionCandidate[]
  blocks: (kind: Submission['kind']) => boolean
  fail: (message: string) => void
  reset: () => void
  onSubmit: (submission: Submission, files: PromptFile[]) => void
}

/** Send what was typed or attached, unless it is blank, blocked, or takes files off-session. */
function submitInput(input: SubmitInput): boolean {
  const value = input.text.trim()
  if ((!value && input.files.length === 0) || input.blocked) return false
  const quoted = input.quote ? `> ${input.quote.text.replace(/\n/g, '\n> ')}\n\n` : ''
  const submission = resolveSubmission(`${quoted}${value}`, input.sessions)
  if (submission.kind !== 'message' && input.files.length > 0) {
    input.fail(label('chat.attach.messageOnly'))
    return false
  }
  // A command or another session is not the chosen specialist's to take; the
  // draft stays put so the message can be sent once the lead is back.
  if (input.blocks(submission.kind)) return false
  input.reset()
  input.onSubmit(submission, input.files)
  return true
}

/** Speak-as, Stop while running, and the primary Send button. */
function ComposerActions({
  running,
  canSend,
  disabled,
  speakAs,
  onSend,
  onStop
}: {
  running: boolean
  canSend: boolean
  disabled: boolean
  speakAs: SpeakAs
  onSend: () => void
  onStop: () => void
}): React.JSX.Element {
  return (
    <div className="order-3 ms-auto flex shrink-0 items-center gap-2">
      <SpeakAsSelect
        options={speakAs.options}
        value={speakAs.value}
        disabled={speakAs.disabled || disabled}
        leadKnown={speakAs.leadKnown}
        onChange={speakAs.choose}
      />
      {running ? (
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label={label('chat.stop')}
          title={label('chat.stop')}
          onClick={onStop}
        >
          <CircleStopIcon aria-hidden />
        </Button>
      ) : null}
      <Button
        type="button"
        size="icon"
        aria-label={label('chat.send')}
        title={label('chat.send')}
        disabled={disabled || !canSend}
        onClick={onSend}
      >
        <SendIcon aria-hidden />
      </Button>
    </div>
  )
}

/** Hidden native picker opened by Add files; it resets so the same file can be picked again. */
function ComposerFilePicker({
  inputRef,
  addButtonRef,
  onFiles
}: {
  inputRef: RefObject<HTMLInputElement | null>
  addButtonRef: RefObject<HTMLButtonElement | null>
  onFiles: (files: File[]) => void
}): React.JSX.Element {
  return (
    <input
      ref={inputRef}
      type="file"
      multiple
      className="hidden"
      tabIndex={-1}
      aria-hidden
      onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? [])
        event.currentTarget.value = ''
        addButtonRef.current?.focus()
        onFiles(files)
      }}
    />
  )
}

interface ComposerRowProps {
  textarea: RefObject<HTMLTextAreaElement | null>
  addButton: RefObject<HTMLButtonElement | null>
  mentions: Mentions
  disabled: boolean
  running: boolean
  placeholder: string
  canSend: boolean
  speakAs: SpeakAs
  onEnter: () => void
  onOpenFiles: () => void
  onSend: () => void
  onStop: () => void
}

/** Add files, the input, then Speak-as, Stop and Send: one row, or input over toolbar when narrow. */
function ComposerRow({
  textarea,
  addButton,
  mentions,
  disabled,
  running,
  placeholder,
  canSend,
  speakAs,
  onEnter,
  onOpenFiles,
  onSend,
  onStop
}: ComposerRowProps): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Button
        ref={addButton}
        type="button"
        variant="outline"
        size="icon"
        aria-label={label('chat.attach.add')}
        title={label('chat.attach.add')}
        disabled={disabled}
        onClick={onOpenFiles}
        className="order-2 shrink-0 @min-[28rem]:order-1"
      >
        <PlusIcon aria-hidden />
      </Button>
      <Textarea
        ref={textarea}
        data-slot="composer-input"
        value={mentions.text}
        disabled={disabled}
        placeholder={placeholder}
        rows={1}
        aria-autocomplete="list"
        aria-expanded={mentions.open}
        aria-controls={mentions.open ? MENTION_LIST_ID : undefined}
        aria-activedescendant={mentions.open ? `${MENTION_LIST_ID}-${mentions.active}` : undefined}
        className="order-1 max-h-40 min-h-9 min-w-0 basis-full resize-none border-0 bg-transparent px-2 py-2 shadow-none focus-visible:ring-0 @min-[28rem]:order-2 @min-[28rem]:flex-1"
        onChange={(event) => mentions.change(event.target.value, event.target.selectionStart)}
        onKeyUp={(event) => {
          if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') {
            mentions.select(event.currentTarget.selectionStart)
          }
        }}
        onBlur={mentions.dismiss}
        onKeyDown={(event) => {
          if (mentions.keyDown(event)) return
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            onEnter()
          }
        }}
      />
      <ComposerActions
        running={running}
        canSend={canSend}
        disabled={disabled}
        speakAs={speakAs}
        onSend={onSend}
        onStop={onStop}
      />
    </div>
  )
}

interface ComposerInputProps {
  sessionID: string | null
  disabled: boolean
  running: boolean
  placeholder: string
  participants: ChatParticipant[]
  sessions: SessionCandidate[]
  quote: QuotedReply | null
  speakAs: SpeakAs
  onSubmit: (submission: Submission, files: PromptFile[]) => void
  onStop: () => void
}

/** Everything one composer's input enclosure renders and acts on. */
interface ComposerState {
  textarea: RefObject<HTMLTextAreaElement | null>
  addButton: RefObject<HTMLButtonElement | null>
  filePicker: RefObject<HTMLInputElement | null>
  attachments: DraftAttachment[]
  reading: number
  addFiles: (files: File[]) => void
  dragging: boolean
  dropHandlers: DropHandlers
  mentions: Mentions
  submit: () => void
  remove: (id: string) => void
  canSend: boolean
}

/** Text, attachments, drag-drop and submission state for one session's composer. */
function useComposerState({
  sessionID,
  disabled,
  participants,
  sessions,
  quote,
  speakAs,
  onSubmit
}: Pick<
  ComposerInputProps,
  'sessionID' | 'disabled' | 'participants' | 'sessions' | 'quote' | 'speakAs' | 'onSubmit'
>): ComposerState {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const fail = useAppStore((state) => state.fail)
  const storedAttachments = useDraftStore((state) =>
    sessionID ? state.attachments[sessionID] : undefined
  )
  const attachments = storedAttachments ?? EMPTY_ATTACHMENTS
  const removeAttachment = useDraftStore((state) => state.removeAttachment)
  const clearAttachments = useDraftStore((state) => state.clearAttachments)
  const { reading, addFiles } = useAttachmentReader(sessionID)
  const { dragging, dropHandlers } = useFileDrop(disabled, addFiles)
  const mentions = useComposerDraft(sessionID, participants, sessions, textarea)

  useEffect(() => {
    const element = textarea.current
    if (element && document.activeElement === element) {
      element.setSelectionRange(mentions.caret, mentions.caret)
    }
  }, [mentions.caret])

  const submit = (): void => {
    const accepted = submitInput({
      text: mentions.text,
      files: toPromptFiles(attachments),
      blocked: disabled || reading > 0,
      quote,
      sessions,
      blocks: speakAs.blocks,
      fail,
      reset: () => {
        mentions.reset()
        if (sessionID) clearAttachments(sessionID)
      },
      onSubmit
    })
    if (accepted) textarea.current?.focus()
  }

  const remove = (id: string): void => {
    if (sessionID) removeAttachment(sessionID, id)
  }
  const canSend = reading === 0 && (mentions.text.trim().length > 0 || attachments.length > 0)
  return {
    textarea,
    addButton,
    filePicker,
    attachments,
    reading,
    addFiles,
    dragging,
    dropHandlers,
    mentions,
    submit,
    remove,
    canSend
  }
}

/** The composer's input enclosure: mention menu, attachment chips, picker and input row. */
export function ComposerInput({
  sessionID,
  disabled,
  running,
  placeholder,
  participants,
  sessions,
  quote,
  speakAs,
  onSubmit,
  onStop
}: ComposerInputProps): React.JSX.Element {
  const {
    textarea,
    addButton,
    filePicker,
    attachments,
    reading,
    addFiles,
    dragging,
    dropHandlers,
    mentions,
    submit,
    remove,
    canSend
  } = useComposerState({
    sessionID,
    disabled,
    participants,
    sessions,
    quote,
    speakAs,
    onSubmit
  })

  return (
    <div className="relative">
      {mentions.open ? (
        <MentionMenu
          id={MENTION_LIST_ID}
          items={mentions.items}
          active={mentions.active}
          onPick={(item) => {
            mentions.pick(item)
            textarea.current?.focus()
          }}
        />
      ) : null}

      {/* The enclosure is the container so the row, chips and picker fold on
          the column's own width, not the window's. */}
      <div
        {...dropHandlers}
        className={
          '@container flex flex-col gap-2 rounded-xl border p-2 transition-colors focus-within:border-ring ' +
          (dragging ? 'border-ring bg-muted/40' : 'border-border/70 bg-card/40')
        }
      >
        {dragging ? (
          <p className="px-1 text-xs font-medium text-foreground">{label('chat.attach.drop')}</p>
        ) : null}
        <ComposerAttachments
          attachments={attachments}
          reading={reading}
          onRemove={remove}
          addButtonRef={addButton}
        />
        <ComposerFilePicker inputRef={filePicker} addButtonRef={addButton} onFiles={addFiles} />
        <ComposerRow
          textarea={textarea}
          addButton={addButton}
          mentions={mentions}
          disabled={disabled}
          running={running}
          placeholder={placeholder}
          canSend={canSend}
          speakAs={speakAs}
          onEnter={submit}
          onOpenFiles={() => filePicker.current?.click()}
          onSend={submit}
          onStop={onStop}
        />
      </div>
    </div>
  )
}

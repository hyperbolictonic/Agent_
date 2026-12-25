import { MessageSquareQuoteIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { useAppStore } from '@/stores/app-store'
import type { ChatTurn, Part } from '../../../../shared/types'
import { quotePassage } from './quote-passage'

/** The part of a reply worth quoting: its text, trimmed to a readable size. */
function quotedText(turn: ChatTurn): string {
  const text = turn.parts
    .filter((part): part is Extract<Part, { type: 'text' }> => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
    .trim()
  return text.length > 500 ? `${text.slice(0, 497)}…` : text
}

/**
 * Quote this reply into the composer. The header uses the quiet icon; the row
 * under the reply spells it out, so a long reply can be quoted from either end.
 */
export function QuoteButton({
  turn,
  name,
  showLabel = false,
  alwaysVisible = false
}: {
  turn: ChatTurn
  name: string
  showLabel?: boolean
  alwaysVisible?: boolean
}): React.JSX.Element | null {
  const sessionID = useAppStore((state) => state.activeSessionID)
  const text = quotedText(turn)

  if (!sessionID || turn.role !== 'assistant' || !text) return null

  return (
    <button
      type="button"
      aria-label={`Quote ${name}`}
      title="Quote reply"
      onClick={() => {
        quotePassage({ sessionID, turnID: turn.id, name, text, source: 'reply' })
      }}
      className={`flex shrink-0 items-center gap-1 rounded-md p-1 text-muted-foreground/70 outline-none transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 ${
        alwaysVisible
          ? 'text-xs opacity-80 hover:opacity-100'
          : 'opacity-0 group-hover/message:opacity-100'
      }`}
    >
      <MessageSquareQuoteIcon className="size-3.5" />
      {showLabel ? <span>Quote</span> : null}
    </button>
  )
}

/** Quote one question or passage from a reply into the composer. */
export function QuoteTextButton({
  text,
  name
}: {
  text: string
  name: string
}): React.JSX.Element | null {
  const sessionID = useAppStore((state) => state.activeSessionID)
  const value = text.trim()
  if (!sessionID || !value) return null
  return (
    <button
      type="button"
      aria-label={label('chat.question.quote')}
      title={label('chat.question.quote')}
      onClick={() => {
        quotePassage({ sessionID, turnID: 'selection', name, text: value, source: 'selection' })
      }}
      className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--chat-question-line)] bg-[var(--chat-question-bg)] px-1.5 py-1 text-[11px] font-medium text-[var(--chat-question)] outline-none transition-colors hover:border-[var(--chat-question)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <MessageSquareQuoteIcon className="size-3.5" />
      <span>{label('chat.quote')}</span>
    </button>
  )
}

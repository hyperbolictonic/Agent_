import { MessageSquareQuoteIcon } from 'lucide-react'
import { useAppStore } from '@/stores/app-store'
import type { ChatTurn, Part } from '../../../../shared/types'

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
  const quoteReply = useAppStore((state) => state.quoteReply)
  const text = quotedText(turn)

  if (!sessionID || turn.role !== 'assistant' || !text) return null

  return (
    <button
      type="button"
      aria-label={`Quote ${name}`}
      title="Quote reply"
      onClick={() => {
        quoteReply({ sessionID, turnID: turn.id, name, text, source: 'reply' })
        document.querySelector<HTMLTextAreaElement>('[data-slot="composer-input"]')?.focus()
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

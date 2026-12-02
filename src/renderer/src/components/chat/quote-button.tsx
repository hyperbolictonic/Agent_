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

/** Add this reply to the composer's quote strip; the text is copied, not linked. */
export function QuoteButton({
  turn,
  name
}: {
  turn: ChatTurn
  name: string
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
        quoteReply({ sessionID, turnID: turn.id, name, text })
        document.querySelector<HTMLTextAreaElement>('[data-slot="composer-input"]')?.focus()
      }}
      className="shrink-0 rounded-md p-1 text-muted-foreground/60 opacity-0 outline-none transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 group-hover/message:opacity-100"
    >
      <MessageSquareQuoteIcon className="size-3.5" />
    </button>
  )
}

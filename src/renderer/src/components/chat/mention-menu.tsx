import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { ChatParticipant } from '../../../../shared/chat-types'

/** The @-mention listbox above the composer. Keyboard is handled by the textarea. */
export function MentionMenu({
  id,
  items,
  active,
  onPick
}: {
  id: string
  items: ChatParticipant[]
  active: number
  onPick: (participant: ChatParticipant) => void
}): React.JSX.Element {
  return (
    <div
      id={id}
      role="listbox"
      aria-label={label('chat.mentions')}
      className="absolute bottom-full left-2 z-20 mb-2 max-h-52 w-72 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md"
    >
      {items.map((participant, index) => (
        <button
          key={participant.handle}
          id={`${id}-${index}`}
          type="button"
          role="option"
          aria-selected={index === active}
          className={cn(
            'flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm',
            index === active
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:bg-muted/60'
          )}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(participant)}
        >
          <span className="truncate">@{participant.handle}</span>
          <span className="ms-auto truncate text-xs text-muted-foreground">{participant.name}</span>
        </button>
      ))}
    </div>
  )
}

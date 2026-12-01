import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Completion } from './use-mentions'

/** The `@`/`#` completion listbox above the composer. Keyboard is the textarea's. */
export function MentionMenu({
  id,
  items,
  active,
  onPick
}: {
  id: string
  items: Completion[]
  active: number
  onPick: (item: Completion) => void
}): React.JSX.Element {
  return (
    <div
      id={id}
      role="listbox"
      aria-label={label('chat.mentions')}
      className="absolute bottom-full left-2 z-20 mb-2 max-h-52 w-72 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md"
    >
      {items.map((item, index) => {
        const key =
          item.kind === 'agent'
            ? item.participant.handle
            : item.kind === 'session'
              ? item.session.key
              : `command:${item.command.name}`
        const sigil = item.kind === 'agent' ? '@' : item.kind === 'session' ? '#' : '/'
        const handle =
          item.kind === 'agent'
            ? item.participant.handle
            : item.kind === 'session'
              ? item.session.handle
              : item.command.name
        const detail =
          item.kind === 'agent'
            ? item.participant.name
            : item.kind === 'session'
              ? (item.session.project ?? 'Session')
              : item.command.summary
        return (
          <button
            key={key}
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
            onClick={() => onPick(item)}
          >
            <span className="shrink-0 truncate">
              {sigil}
              {handle}
            </span>
            <span className="ms-auto truncate text-xs text-muted-foreground">{detail}</span>
          </button>
        )
      })}
    </div>
  )
}

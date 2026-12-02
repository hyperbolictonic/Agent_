import { cn } from 'cn'
import { useInbox } from '@/hooks/use-inbox'
import type { LinkDelivery, SessionLink } from '@/stores/link-store'

/** The linked-session bar above the composer. */
export function LinkedSession({
  link,
  onOpen,
  onDelivery,
  onUnlink
}: {
  link: SessionLink
  onOpen: () => void
  onDelivery: (delivery: LinkDelivery) => void
  onUnlink: () => void
}): React.JSX.Element {
  const queued = useInbox(link.sessionID)
  return (
    <div className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
      <span className="min-w-0 truncate">Linked to {link.title}</span>
      {queued > 0 ? <span className="shrink-0">{queued} queued</span> : null}
      <div className="ms-auto flex shrink-0 items-center gap-1">
        {(['queue', 'steer'] as const).map((delivery) => (
          <button
            key={delivery}
            type="button"
            aria-pressed={link.delivery === delivery}
            title={
              delivery === 'queue'
                ? 'Wait for the linked session to finish its current turn'
                : 'Redirect the linked session at its next step'
            }
            className={cn(
              'rounded px-1.5 py-0.5 capitalize underline-offset-2 hover:text-foreground',
              link.delivery === delivery
                ? 'bg-background text-foreground shadow-sm'
                : 'hover:underline'
            )}
            onClick={() => onDelivery(delivery)}
          >
            {delivery}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="shrink-0 underline-offset-2 hover:text-foreground hover:underline"
        onClick={onOpen}
      >
        Open
      </button>
      <button
        type="button"
        className="shrink-0 underline-offset-2 hover:text-foreground hover:underline"
        onClick={onUnlink}
      >
        Unlink
      </button>
    </div>
  )
}

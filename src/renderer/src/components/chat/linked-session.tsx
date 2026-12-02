import type { SessionLink } from '@/stores/link-store'

/** The linked-session bar above the composer. */
export function LinkedSession({
  link,
  onOpen,
  onUnlink
}: {
  link: SessionLink
  onOpen: () => void
  onUnlink: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
      <span className="min-w-0 truncate">Linked to {link.title}</span>
      <button
        type="button"
        className="ms-auto shrink-0 underline-offset-2 hover:text-foreground hover:underline"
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

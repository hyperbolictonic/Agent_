import { CircleXIcon, LoaderCircleIcon, MessageCircleQuestionIcon } from 'lucide-react'
import { MetaText } from '@/components/common'
import { label } from '../../../../shared/labels'

/** The one state worth surfacing on a session or project row, in priority order. */
export type SessionAttention = 'approval' | 'failed' | 'unread'

/**
 * Priority-ordered attention or working indicator; renders at most one mark.
 * Working copy is visible when `text` is given and screen-reader only otherwise.
 */
export function StatusMark({
  attention,
  running,
  text
}: {
  attention?: SessionAttention
  running: boolean
  /** Visible working text; the sidebar omits it so only AT hears the spinner. */
  text?: string
}): React.JSX.Element | null {
  if (attention === 'approval') {
    return (
      <span
        role="img"
        aria-label={label('sessions.attention.approval')}
        title={label('sessions.attention.approval')}
      >
        <MessageCircleQuestionIcon className="size-3.5 text-amber-500" />
      </span>
    )
  }
  if (attention === 'failed') {
    return (
      <span
        role="img"
        aria-label={label('sessions.attention.failed')}
        title={label('sessions.attention.failed')}
      >
        <CircleXIcon className="size-3.5 text-destructive" />
      </span>
    )
  }
  if (running) {
    return (
      <span role="status" className="inline-flex shrink-0 items-center gap-1.5">
        <LoaderCircleIcon
          aria-hidden
          className="size-3.5 animate-spin text-primary motion-reduce:animate-none"
        />
        {text ? (
          <MetaText>{text}</MetaText>
        ) : (
          <span className="sr-only">{label('sessions.running')}</span>
        )}
      </span>
    )
  }
  if (attention === 'unread') {
    return (
      <span
        role="img"
        aria-label={label('sessions.unread')}
        title={label('sessions.unread')}
        className="size-2 shrink-0 rounded-full bg-primary ring-2 ring-primary/20"
      />
    )
  }
  return null
}

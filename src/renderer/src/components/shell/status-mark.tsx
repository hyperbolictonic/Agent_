import { CircleAlertIcon, CircleXIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'

/** The one state worth surfacing on a session or project row, in priority order. */
export type SessionAttention = 'approval' | 'failed' | 'unread'

/** Priority-ordered attention or running indicator; renders at most one mark. */
export function StatusMark({
  attention,
  running
}: {
  attention?: SessionAttention
  running: boolean
}): React.JSX.Element | null {
  if (attention === 'approval') {
    return (
      <span role="img" aria-label={label('sessions.attention.approval')}>
        <CircleAlertIcon className="size-3.5 text-amber-500" />
      </span>
    )
  }
  if (attention === 'failed') {
    return (
      <span role="img" aria-label={label('sessions.attention.failed')}>
        <CircleXIcon className="size-3.5 text-destructive" />
      </span>
    )
  }
  if (running) {
    return (
      <span role="status" className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary">
        <span className="sr-only">{label('sessions.running')}</span>
      </span>
    )
  }
  if (attention === 'unread') {
    return (
      <span
        role="img"
        aria-label={label('sessions.unread')}
        className="size-1.5 shrink-0 rounded-full bg-primary"
      />
    )
  }
  return null
}

import { cn } from 'cn'
import { AgentAvatar } from './agent-avatar'

/** The fields one avatar row needs; a Bot or a ChatCandidate both satisfy it. */
export interface AgentLook {
  name: string
  color: string
  src?: string
  background?: string | null
  badge?: string
}

/**
 * When to use: one agent's avatar and name as a single row, inside a sidebar
 * button, a filter chip or a schedule row. Owns the gap and the truncation so
 * callers stop re-spelling them.
 */
export function AgentIdentity({
  look,
  nameClassName,
  className
}: {
  look: AgentLook
  /** The only per-site difference: muted in a schedule row, plain in a picker. */
  nameClassName?: string
  className?: string
}): React.JSX.Element {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <AgentAvatar {...look} />
      <span className={cn('truncate', nameClassName)}>{look.name}</span>
    </span>
  )
}

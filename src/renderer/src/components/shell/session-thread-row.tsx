import { ChevronRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { Button } from '@/components/ui/button'
import { SidebarMenu } from '@/components/ui/sidebar'
import { worstAttention, type SessionAttentionApi } from './session-attention'
import { SessionRow } from './session-row'
import type { SessionThreadNode } from './session-threads'

/** Child indent per level, capped so a deep thread keeps a usable title width. */
const CHILD_INDENT = ['ps-0', 'ps-4', 'ps-8'] as const

/** The indent class for one level of nesting, capped at the deepest step. */
function indentOf(level: number): string {
  if (level >= CHILD_INDENT.length) return 'ps-12'
  return CHILD_INDENT[level]
}

/** Every session below this row, depth first, for folding a collapsed thread's urgency. */
function threadDescendants(node: SessionThreadNode): SessionSummary[] {
  return node.children.flatMap((child) => [child.session, ...threadDescendants(child)])
}

/** What every row in one thread tree needs from the Sessions view. */
interface ThreadRowProps {
  bots: Bot[]
  activeSessionID: string | null
  attention: SessionAttentionApi
  /** The project line for a top-level row; child rows read their own agent instead. */
  detailOf: (session: SessionSummary) => string | undefined
  expanded: Set<string>
  onToggle: (sessionID: string) => void
  onSelect: (sessionID: string) => void
}

/** One session row with its chevron, plus the nested rows it discloses. */
export function SessionThreadRow({
  node,
  ...view
}: ThreadRowProps & { node: SessionThreadNode }): React.JSX.Element {
  const { session, depth, context, children } = node
  const open = view.expanded.has(session.id)
  const controlsID = `session-thread-children-${session.id}`
  const toggleLabel = label(open ? 'threads.collapse' : 'threads.expand', {
    title: session.title
  })
  // An open row shows its own state because the children show theirs. A
  // collapsed row also folds in what its hidden descendants would show, so a
  // waiting approval cannot disappear behind a closed thread.
  const hidden = open ? [] : threadDescendants(node)
  const mark = worstAttention([
    view.attention.attentionOf(session),
    ...hidden.map((child) => view.attention.attentionOf(child))
  ])
  const running =
    view.attention.isRunning(session) || hidden.some((child) => view.attention.isRunning(child))

  return (
    <SessionRow
      session={session}
      bots={view.bots}
      active={session.id === view.activeSessionID}
      running={running}
      attention={mark}
      detail={depth === 0 ? view.detailOf(session) : undefined}
      depth={depth}
      context={context}
      childCount={children.length}
      disclosure={
        children.length > 0 ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={toggleLabel}
            aria-expanded={open}
            aria-controls={controlsID}
            title={toggleLabel}
            onClick={() => view.onToggle(session.id)}
          >
            <ChevronRightIcon className={cn('transition-transform', open && 'rotate-90')} />
          </Button>
        ) : undefined
      }
      subtree={
        children.length > 0 ? (
          <SidebarMenu id={controlsID} className={indentOf(depth + 1)}>
            {open
              ? children.map((child) => (
                  <SessionThreadRow key={child.session.id} node={child} {...view} />
                ))
              : null}
          </SidebarMenu>
        ) : undefined
      }
      onSelect={() => view.onSelect(session.id)}
    />
  )
}

/** The root rows of a thread forest. */
export function SessionThreadList({
  nodes,
  ...view
}: ThreadRowProps & { nodes: SessionThreadNode[] }): React.JSX.Element {
  return (
    <SidebarMenu>
      {nodes.map((node) => (
        <SessionThreadRow key={node.session.id} node={node} {...view} />
      ))}
    </SidebarMenu>
  )
}

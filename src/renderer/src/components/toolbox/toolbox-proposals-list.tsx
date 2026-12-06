import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { ToolProposalSummary } from '../../../../shared/tool-types'
import { HintText, MetaText, Row } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { relativeTime, useNow } from '@/lib/time'
import { formatCodeSize, kindLabel, verdictLabel } from './toolbox-proposal-format'
import { categoryLabel } from './toolbox-taxonomy'

/** One selectable row: name and kind, id, taxonomy, discovery and age. */
function ProposalRow({
  proposal,
  selected,
  now,
  rowRefs,
  onSelect
}: {
  proposal: ToolProposalSummary
  selected: boolean
  now: number
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onSelect: () => void
}): React.JSX.Element {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        ref={(element) => {
          if (element) rowRefs.current.set(proposal.id, element)
          else rowRefs.current.delete(proposal.id)
        }}
        onClick={onSelect}
        className={cn(
          'flex w-full min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2 text-start outline-none transition-colors',
          'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
          selected ? 'border-border bg-muted' : 'border-transparent hover:bg-muted'
        )}
      >
        <Row as="span" className="min-w-0">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{proposal.name}</span>
          <Badge variant="outline" className="shrink-0">
            {kindLabel(proposal.kind)}
          </Badge>
        </Row>
        <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
          {proposal.toolID}
        </span>
        <span className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span>{categoryLabel(proposal.category)}</span>
          {proposal.tags.length > 0 ? (
            <span className="min-w-0 max-w-full truncate">{proposal.tags.join(', ')}</span>
          ) : null}
        </span>
        <span className="min-w-0 truncate text-[11px] text-muted-foreground">
          {proposal.candidateID === null
            ? verdictLabel(proposal.verdict)
            : `${verdictLabel(proposal.verdict)} \u00b7 ${proposal.candidateID}`}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {`${relativeTime(proposal.createdAt, now)} \u00b7 ${formatCodeSize(proposal.codeBytes)}`}
        </span>
      </button>
    </li>
  )
}

/** Loading, load failure, and the empty queue, above any rows still shown. */
function ProposalListStates({
  proposals,
  loading,
  error,
  onRetry
}: {
  proposals: ToolProposalSummary[] | null
  loading: boolean
  error: boolean
  onRetry: () => void
}): React.JSX.Element {
  return (
    <>
      {loading && proposals === null ? (
        <div role="status" className="px-1">
          <MetaText>{label('toolbox.proposals.loading')}</MetaText>
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="mb-2 flex flex-wrap items-center gap-2 px-1">
          <HintText tone="danger" className="p-0">
            {label('toolbox.proposals.listError')}
          </HintText>
          <Button variant="outline" size="sm" onClick={onRetry}>
            {label('toolbox.retry')}
          </Button>
        </div>
      ) : null}
    </>
  )
}

/**
 * The pending proposals as a labelled list of native buttons, oldest first. The
 * rows and every state come from the queue, never from a cached detail.
 */
export function ToolboxProposalsList({
  proposals,
  loading,
  error,
  selectedID,
  rowRefs,
  onSelect,
  onRetry
}: {
  proposals: ToolProposalSummary[] | null
  loading: boolean
  error: boolean
  selectedID: string | null
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onSelect: (id: string) => void
  onRetry: () => void
}): React.JSX.Element {
  const now = useNow()
  const rows = proposals ?? []
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
      <ProposalListStates proposals={proposals} loading={loading} error={error} onRetry={onRetry} />
      {rows.length > 0 ? (
        <ul aria-label={label('toolbox.proposals.list')} className="flex list-none flex-col gap-1">
          {rows.map((proposal) => (
            <ProposalRow
              key={proposal.id}
              proposal={proposal}
              selected={proposal.id === selectedID}
              now={now}
              rowRefs={rowRefs}
              onSelect={() => onSelect(proposal.id)}
            />
          ))}
        </ul>
      ) : null}
    </div>
  )
}

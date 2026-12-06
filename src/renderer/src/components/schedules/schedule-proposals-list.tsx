import { label } from '../../../../shared/labels'
import type { ScheduleProposal } from '../../../../shared/schedule-proposal-types'
import { MetaText, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { summarizeCron } from './cron-builder'
import { relativeTime, useNow } from './schedule-time'

/** What the queue list needs to draw one row and its states. */
export interface ScheduleProposalsListProps {
  proposals: ScheduleProposal[] | null
  loading: boolean
  error: boolean
  selectedID: string | null
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onSelect: (id: string) => void
  onRetry: () => void
}

/** One selectable row: name, the cadence in plain words, and its age. */
function ProposalRow({
  proposal,
  selected,
  now,
  rowRefs,
  onSelect
}: {
  proposal: ScheduleProposal
  selected: boolean
  now: number
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onSelect: (id: string) => void
}): React.JSX.Element {
  const skin = selected ? 'border-border bg-muted' : 'border-transparent hover:bg-muted'
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(proposal.id)}
        ref={(element) => {
          if (element) rowRefs.current.set(proposal.id, element)
          else rowRefs.current.delete(proposal.id)
        }}
        className={`flex w-full min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2 text-start outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 ${skin}`}
      >
        <span className="min-w-0 truncate text-sm font-medium">{proposal.name}</span>
        <MetaText as="span" className="truncate">
          {proposal.runKind === 'tool'
            ? `${label('schedules.proposals.toolBadge')} · ${summarizeCron(proposal.cron)}`
            : summarizeCron(proposal.cron)}
        </MetaText>
        <MetaText as="span">{relativeTime(proposal.createdAt, now)}</MetaText>
      </button>
    </li>
  )
}

/**
 * The pending schedule proposals as a labelled list of native buttons, oldest
 * first. Every row and state comes from the queue, never from a cached detail.
 */
export function ScheduleProposalsList(props: ScheduleProposalsListProps): React.JSX.Element {
  const now = useNow()
  const rows = props.proposals ?? []
  const items = rows.map((proposal) => (
    <ProposalRow
      key={proposal.id}
      proposal={proposal}
      selected={proposal.id === props.selectedID}
      now={now}
      rowRefs={props.rowRefs}
      onSelect={props.onSelect}
    />
  ))
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      {props.loading && props.proposals === null ? (
        <div role="status">
          <MetaText>{label('schedules.proposals.loading')}</MetaText>
        </div>
      ) : null}
      {props.error ? (
        <div role="alert" className="mb-2">
          <Stack gap={2}>
            <p className="text-xs break-words text-destructive">
              {label('schedules.proposals.listError')}
            </p>
            <Button variant="outline" size="sm" className="w-fit" onClick={props.onRetry}>
              {label('schedules.retry')}
            </Button>
          </Stack>
        </div>
      ) : null}
      {items.length > 0 ? (
        <ul
          aria-label={label('schedules.proposals.list')}
          className="flex list-none flex-col gap-1"
        >
          {items}
        </ul>
      ) : null}
    </div>
  )
}

import { label } from '../../../../shared/labels'
import type { ScheduleProposal } from '../../../../shared/schedule-proposal-types'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { summarizeCron } from './cron-builder'
import type { ProposalDecision } from './use-schedule-proposals'

/** The create or reject confirmation, naming the job and what it does. */
export function ScheduleProposalsConfirm({
  decision,
  proposal,
  pending,
  error,
  onConfirm,
  onClose
}: {
  decision: ProposalDecision
  proposal: ScheduleProposal
  pending: boolean
  error: string | null
  onConfirm: () => void
  onClose: () => void
}): React.JSX.Element {
  const creating = decision === 'approve'
  return (
    <ConfirmDialog
      open
      title={label(creating ? 'schedules.proposals.create' : 'schedules.proposals.rejectTitle')}
      description={
        creating
          ? label('schedules.proposals.createDescription', {
              name: proposal.name,
              cadence: summarizeCron(proposal.cron)
            })
          : label('schedules.proposals.rejectDescription', {
              name: proposal.name,
              cadence: summarizeCron(proposal.cron)
            })
      }
      confirmLabel={label(
        pending
          ? creating
            ? 'schedules.proposals.creating'
            : 'schedules.proposals.rejecting'
          : creating
            ? 'schedules.proposals.create'
            : 'schedules.proposals.reject'
      )}
      cancelLabel={label('common.cancel')}
      destructive={!creating}
      pending={pending}
      error={error}
      onConfirm={onConfirm}
      onOpenChange={(open) => {
        if (!open && !pending) onClose()
      }}
    />
  )
}

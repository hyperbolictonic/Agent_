import { AlertTriangleIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { ToolDetail, ToolProposal } from '../../../../shared/tool-types'
import { MetaText, WrapText } from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import type { ProposalDecision } from './use-toolbox-proposals'

/**
 * The approve or reject confirmation, naming the proposal and what it writes.
 */
export function ToolboxProposalsConfirm({
  decision,
  detail,
  current,
  pending,
  approveBlocked,
  unverified,
  error,
  onConfirm,
  onClose
}: {
  decision: ProposalDecision
  detail: ToolProposal
  current: ToolDetail | null
  pending: boolean
  /** True while the version check that gates approval has not settled. */
  approveBlocked: boolean
  /** True when that check failed, so approval stays blocked and needs a retry. */
  unverified: boolean
  error: string | null
  onConfirm: () => void
  onClose: () => void
}): React.JSX.Element {
  const approving = decision === 'approve'
  const version = detail.kind === 'version'
  const stale =
    approving && version && detail.baseVersion !== null && current !== null
      ? current.manifest.version !== detail.baseVersion
      : false
  const override = approving && !version && detail.verdict !== 'new'
  const destination = label(
    version ? 'toolbox.proposals.versionDestination' : 'toolbox.proposals.createDestination'
  )
  const description = approving
    ? label(
        version
          ? 'toolbox.proposals.approveVersionDescription'
          : 'toolbox.proposals.approveCreateDescription',
        { name: detail.name, id: detail.toolID }
      )
    : label('toolbox.proposals.rejectDescription', { name: detail.name, id: detail.toolID })
  const confirmName = label(
    approving
      ? version
        ? 'toolbox.proposals.approveVersion'
        : 'toolbox.proposals.approveCreate'
      : 'toolbox.proposals.reject'
  )
  return (
    <ConfirmDialog
      open
      title={approving ? destination : label('toolbox.proposals.reject')}
      description={description}
      confirmLabel={
        pending
          ? label(approving ? 'toolbox.proposals.approving' : 'toolbox.proposals.rejecting')
          : confirmName
      }
      cancelLabel={label('common.cancel')}
      destructive={!approving}
      pending={pending}
      confirmDisabled={approving && approveBlocked}
      error={error}
      onConfirm={onConfirm}
      onOpenChange={(open) => {
        if (!open && !pending) onClose()
      }}
    >
      {approving && unverified ? (
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <AlertTriangleIcon className="mt-px size-4 shrink-0" aria-hidden />
          <WrapText role="status">{label('toolbox.proposals.versionUnverified')}</WrapText>
        </div>
      ) : null}
      {override ? (
        <MetaText as="p" className="break-words">
          {label('toolbox.proposals.approveOverrideDescription')}
        </MetaText>
      ) : null}
      {stale ? (
        <MetaText as="p" className="break-words">
          {label('toolbox.proposals.stale', {
            base: detail.baseVersion ?? '',
            current: current?.manifest.version ?? ''
          })}
        </MetaText>
      ) : null}
    </ConfirmDialog>
  )
}

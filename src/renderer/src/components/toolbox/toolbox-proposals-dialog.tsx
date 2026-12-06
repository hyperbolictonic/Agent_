import { AlertTriangleIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { ToolProposalKind } from '../../../../shared/tool-types'
import { MetaText, WrapText } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { ToolboxDetailBack } from './toolbox-detail-states'
import { ToolboxProposalDetail } from './toolbox-proposal-detail'
import { ToolboxProposalsConfirm } from './toolbox-proposals-confirm'
import { ToolboxProposalsList } from './toolbox-proposals-list'
import {
  useToolboxProposals,
  type ProposalDecision,
  type ToolboxProposals
} from './use-toolbox-proposals'

/** The container width at which the list and detail sit side by side. */
const PROPOSAL_SPLIT_PX = 860

/** Where focus should land once the next render has produced the element. */
type ProposalFocus = { kind: 'row'; id: string } | { kind: 'heading'; id: string }

/**
 * Queue a focus target and apply it after a render, so a pane that only becomes
 * visible on that render (the list after Back) still receives focus.
 */
function useProposalFocus(
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>,
  headingRef: React.RefObject<HTMLHeadingElement | null>
): (target: ProposalFocus) => void {
  const pending = useRef<ProposalFocus | null>(null)
  useEffect(() => {
    const target = pending.current
    if (!target) return
    if (target.kind === 'row') {
      const row = rowRefs.current.get(target.id)
      if (!row) return
      pending.current = null
      row.focus()
      return
    }
    const heading = headingRef.current
    if (!heading || heading.dataset.proposalId !== target.id) return
    pending.current = null
    heading.focus()
  })
  return (target) => {
    pending.current = target
  }
}

/** The two panes, or the empty queue, inside the dialog's scrolling rules. */
function ProposalsBody({
  view,
  bodyRef,
  rowRefs,
  headingRef,
  onSelect,
  onBack
}: {
  view: ToolboxProposals
  bodyRef: React.RefObject<HTMLDivElement | null>
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  headingRef: React.RefObject<HTMLHeadingElement | null>
  onSelect: (id: string) => void
  onBack: () => void
}): React.JSX.Element {
  const empty = view.proposals !== null && view.proposals.length === 0
  return (
    <div ref={bodyRef} className="@container flex min-h-0 flex-1">
      {empty ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center">
          <MetaText>{label('toolbox.proposals.empty')}</MetaText>
        </div>
      ) : (
        <>
          <div
            role="region"
            aria-label={label('toolbox.proposals.list')}
            className={cn(
              'flex min-h-0 w-full flex-col border-border/60',
              '@min-[860px]:w-80 @min-[860px]:shrink-0 @min-[860px]:border-r',
              view.selectedID !== null && 'hidden @min-[860px]:flex'
            )}
          >
            <ToolboxProposalsList
              proposals={view.proposals}
              loading={view.listLoading}
              error={view.listError}
              selectedID={view.selectedID}
              rowRefs={rowRefs}
              onSelect={onSelect}
              onRetry={() => void view.refresh()}
            />
          </div>
          <div
            className={cn(
              'flex min-h-0 min-w-0 flex-1 flex-col',
              view.selectedID === null && 'hidden @min-[860px]:flex'
            )}
          >
            <ToolboxDetailBack text={label('toolbox.proposals.back')} onBack={onBack} />
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
              <ToolboxProposalDetail
                selectedID={view.selectedID}
                summary={view.summary}
                detail={view.detail}
                loading={view.detailLoading}
                error={view.detailError}
                errorMessage={view.detailErrorMessage}
                current={view.current}
                headingRef={headingRef}
                onRefresh={() => void view.refresh()}
                onRetry={view.retryDetail}
              />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Outline Reject and primary Approve, disabled until a proposal can be decided. */
function ProposalsFooter({
  kind,
  canDecide,
  approveBlocked,
  unverified,
  pending,
  onRetryCurrent,
  onApprove,
  onReject,
  onClose
}: {
  kind: ToolProposalKind | null
  canDecide: boolean
  approveBlocked: boolean
  unverified: boolean
  pending: boolean
  onRetryCurrent: () => void
  onApprove: () => void
  onReject: () => void
  onClose: () => void
}): React.JSX.Element {
  if (kind === null) {
    return (
      <Button variant="outline" onClick={onClose}>
        {label('common.cancel')}
      </Button>
    )
  }
  return (
    <>
      {unverified ? (
        <div className="me-auto flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <AlertTriangleIcon className="size-4 shrink-0" aria-hidden />
          <WrapText role="status">{label('toolbox.proposals.versionUnverified')}</WrapText>
          <Button variant="outline" size="sm" onClick={onRetryCurrent}>
            {label('toolbox.retry')}
          </Button>
        </div>
      ) : null}
      <Button variant="outline" disabled={pending || !canDecide} onClick={onReject}>
        {label('toolbox.proposals.reject')}
      </Button>
      <Button disabled={pending || !canDecide || approveBlocked} onClick={onApprove}>
        {label(
          kind === 'version'
            ? 'toolbox.proposals.approveVersion'
            : 'toolbox.proposals.approveCreate'
        )}
      </Button>
    </>
  )
}

/** Focus the oldest row once the list lands, or the title when it has none. */
function useInitialFocus(
  view: ToolboxProposals,
  requestFocus: (target: ProposalFocus) => void,
  titleRef: React.RefObject<HTMLHeadingElement | null>
): void {
  const focused = useRef(false)
  useEffect(() => {
    if (focused.current) return
    const first = view.proposals?.[0]
    if (first) {
      focused.current = true
      requestFocus({ kind: 'row', id: first.id })
      return
    }
    if (view.proposals !== null || view.listError) {
      focused.current = true
      titleRef.current?.focus()
    }
  }, [view.proposals, view.listError, requestFocus, titleRef])
}

/** Confirmation state, the decision call, and the focus move that follows it. */
function useProposalReview({
  view,
  narrow,
  requestFocus,
  onClose,
  onDecided
}: {
  view: ToolboxProposals
  narrow: () => boolean
  requestFocus: (target: ProposalFocus) => void
  onClose: () => void
  onDecided: (outcome: 'approved' | 'rejected' | 'gone') => void
}): {
  confirm: ProposalDecision | null
  openConfirm(decision: ProposalDecision): void
  decide(): Promise<void>
  closeConfirm(): void
  selectRow(id: string): void
  back(): void
} {
  const [confirm, setConfirm] = useState<ProposalDecision | null>(null)

  const openConfirm = (decision: ProposalDecision): void => {
    if (view.pending || view.detail === null) return
    view.clearError()
    // The stored version is authoritative, so read it again before asking.
    if (decision === 'approve' && view.detail.kind === 'version') view.reloadCurrent()
    setConfirm(decision)
  }

  const decide = async (): Promise<void> => {
    const proposal = view.detail
    const rows = view.proposals ?? []
    if (confirm === null || proposal === null) return
    const index = Math.max(
      rows.findIndex((row) => row.id === proposal.id),
      0
    )
    const outcome = await view.decide(confirm)
    if (outcome.kind === 'failed') return
    setConfirm(null)
    if (outcome.kind === 'gone') {
      // Decided elsewhere: the caller's count and list are stale, but this is
      // not our outcome to announce.
      onDecided('gone')
      return
    }
    onDecided(outcome.kind)
    const survivors = rows.filter((row) => row.id !== proposal.id)
    const next = survivors[Math.min(index, survivors.length - 1)]
    if (!next) {
      onClose()
      return
    }
    view.select(narrow() ? null : next.id)
    requestFocus({ kind: 'row', id: next.id })
  }

  const selectRow = (id: string): void => {
    view.select(id)
    if (narrow()) requestFocus({ kind: 'heading', id })
  }

  const back = (): void => {
    const id = view.selectedID
    view.select(null)
    if (id !== null) requestFocus({ kind: 'row', id })
  }

  return {
    confirm,
    openConfirm,
    decide,
    closeConfirm: () => setConfirm(null),
    selectRow,
    back
  }
}

/**
 * Review and decide one agent proposal: the pending queue beside the full
 * proposal, with approve and reject each confirming what they write.
 * @chrome review - Read a proposal and decide to approve or reject it.
 * @surface toolbox.proposals - Review and decide an agent's tool proposal.
 */
export function ToolboxProposalsDialog({
  onClose,
  onDecided
}: {
  /** Close without deciding: Escape, the close button, or the footer's Cancel. */
  onClose: () => void
  /** A decision landed; the caller refreshes its count and the workspace. */
  onDecided: (outcome: 'approved' | 'rejected' | 'gone') => void
}): React.JSX.Element {
  const rowRefs = useRef(new Map<string, HTMLButtonElement>())
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const requestFocus = useProposalFocus(rowRefs, headingRef)
  const narrow = (): boolean => {
    const width = bodyRef.current?.clientWidth
    return width !== undefined && width > 0 && width < PROPOSAL_SPLIT_PX
  }
  const view = useToolboxProposals(() => !narrow())
  const review = useProposalReview({ view, narrow, requestFocus, onClose, onDecided })
  const kind = view.detail?.kind ?? view.summary?.kind ?? null
  const version = kind === 'version'
  const canDecide = view.detail !== null && !view.detailLoading && view.detailError === null
  const approveBlocked = version && (view.currentLoading || view.currentUnverified)

  useInitialFocus(view, requestFocus, titleRef)

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !view.pending) onClose()
      }}
    >
      <DialogContent className="flex h-[min(88vh,56rem)] max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="shrink-0 gap-1 px-4 pt-4 pb-2 pe-10">
          <DialogTitle ref={titleRef} tabIndex={-1} className="outline-none">
            {label('toolbox.proposals.title')}
          </DialogTitle>
          <DialogDescription>{label('toolbox.proposals.description')}</DialogDescription>
        </DialogHeader>
        <ProposalsBody
          view={view}
          bodyRef={bodyRef}
          rowRefs={rowRefs}
          headingRef={headingRef}
          onSelect={review.selectRow}
          onBack={review.back}
        />
        <DialogFooter className="mx-0 mb-0 shrink-0 flex-col-reverse gap-2 rounded-none border-t bg-muted px-4 py-3 sm:flex-row sm:items-center sm:justify-end">
          <ProposalsFooter
            kind={kind}
            canDecide={canDecide}
            approveBlocked={approveBlocked}
            unverified={version && view.currentUnverified}
            pending={view.pending}
            onRetryCurrent={view.reloadCurrent}
            onApprove={() => review.openConfirm('approve')}
            onReject={() => review.openConfirm('reject')}
            onClose={onClose}
          />
        </DialogFooter>
      </DialogContent>
      {review.confirm !== null && view.detail !== null ? (
        <ToolboxProposalsConfirm
          decision={review.confirm}
          detail={view.detail}
          current={view.current}
          pending={view.pending}
          approveBlocked={approveBlocked}
          unverified={view.currentUnverified}
          error={view.error}
          onConfirm={() => void review.decide()}
          onClose={review.closeConfirm}
        />
      ) : null}
    </Dialog>
  )
}

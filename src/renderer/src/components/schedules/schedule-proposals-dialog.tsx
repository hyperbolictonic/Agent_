import { ArrowLeftIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { MetaText } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { ScheduleProposalDetail } from './schedule-proposal-detail'
import { ScheduleProposalsConfirm } from './schedule-proposals-confirm'
import { ScheduleProposalsList } from './schedule-proposals-list'
import { useProposalTool } from './use-proposal-tool'
import type { ProposalToolState } from './use-proposal-tool'
import {
  useScheduleProposals,
  type ProposalDecision,
  type ScheduleProposals
} from './use-schedule-proposals'

/** The container width at which the list and detail sit side by side. */
const PROPOSAL_SPLIT_PX = 860

/** Where focus should land once the next render has produced the element. */
type ProposalFocus = { kind: 'row'; id: string } | { kind: 'heading'; id: string }

/**
 * Queue a focus target and apply it after a render, so a pane that only becomes
 * visible on that render (the list after Back) still receives focus.
 */
function useQueuedFocus(): {
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  headingRef: React.RefObject<HTMLHeadingElement | null>
  put(target: ProposalFocus): void
} {
  const rows = useRef(new Map<string, HTMLButtonElement>())
  const heading = useRef<HTMLHeadingElement | null>(null)
  const queued = useRef<ProposalFocus | null>(null)

  useEffect(() => {
    const target = queued.current
    if (!target) return
    const element = target.kind === 'row' ? rows.current.get(target.id) : heading.current
    if (!element) return
    // A heading is reused across selections: only the named one may take focus.
    if (target.kind === 'heading' && element.dataset.proposalId !== target.id) return
    queued.current = null
    element.focus()
  })

  return {
    rowRefs: rows,
    headingRef: heading,
    put: (target) => {
      queued.current = target
    }
  }
}

/** True below the width where the two panes stop fitting side by side. */
function isNarrow(element: HTMLDivElement | null): boolean {
  const width = element?.clientWidth
  return width !== undefined && width > 0 && width < PROPOSAL_SPLIT_PX
}

/** The narrow-width Back control that returns from the detail to the queue. */
function BackBar({ text, onBack }: { text: string; onBack: () => void }): React.JSX.Element {
  return (
    <div className="shrink-0 px-6 pt-4 @min-[860px]:hidden">
      <Button variant="ghost" size="sm" className="gap-1" onClick={onBack}>
        <ArrowLeftIcon aria-hidden />
        {text}
      </Button>
    </div>
  )
}

/** The queue beside the selected proposal, or the empty queue, in one body. */
function ProposalsBody({
  view,
  frameRef,
  focus,
  tool,
  repinPending,
  repinError,
  pick,
  leave,
  onRepin
}: {
  view: ScheduleProposals
  frameRef: React.RefObject<HTMLDivElement | null>
  focus: {
    rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
    headingRef: React.RefObject<HTMLHeadingElement | null>
  }
  tool: ProposalToolState
  repinPending: boolean
  repinError: string | null
  pick: (id: string) => void
  leave: () => void
  onRepin: (version: number) => void
}): React.JSX.Element {
  const empty = view.proposals !== null && view.proposals.length === 0
  return (
    <div ref={frameRef} className="@container flex min-h-0 flex-1">
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] @min-[860px]:grid-cols-[20rem_minmax(0,1fr)]">
        {empty ? (
          <MetaText as="p" className="m-auto p-6 text-center @min-[860px]:col-span-2">
            {label('schedules.proposals.empty')}
          </MetaText>
        ) : (
          <>
            <div
              role="region"
              aria-label={label('schedules.proposals.list')}
              className={cn(
                'flex min-h-0 min-w-0 flex-col border-border/60',
                '@min-[860px]:border-e',
                view.selectedID !== null && 'hidden @min-[860px]:flex'
              )}
            >
              <ScheduleProposalsList
                proposals={view.proposals}
                loading={view.listLoading}
                error={view.listError}
                selectedID={view.selectedID}
                rowRefs={focus.rowRefs}
                onSelect={pick}
                onRetry={() => void view.refresh()}
              />
            </div>
            <div
              className={cn(
                'flex min-h-0 min-w-0 flex-col',
                view.selectedID === null && 'hidden @min-[860px]:flex'
              )}
            >
              <BackBar text={label('schedules.proposals.back')} onBack={leave} />
              <div className="min-h-0 flex-1 overflow-y-auto p-6">
                <ScheduleProposalDetail
                  detail={view.detail}
                  summary={view.summary}
                  selectedID={view.selectedID}
                  loading={view.detailLoading}
                  error={view.detailError}
                  errorMessage={view.detailErrorMessage}
                  tool={tool}
                  repinPending={repinPending}
                  repinError={repinError}
                  headingRef={focus.headingRef}
                  onRefresh={() => void view.refresh()}
                  onRetry={view.retryDetail}
                  onRepin={onRepin}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** Focus the oldest row once the queue lands, or the title when it has none. */
function useEntryFocus(
  view: ScheduleProposals,
  put: (target: ProposalFocus) => void,
  title: React.RefObject<HTMLHeadingElement | null>
): void {
  const placed = useRef(false)
  useEffect(() => {
    if (placed.current) return
    const oldest = view.proposals?.[0]
    if (!oldest && view.proposals === null && !view.listError) return
    placed.current = true
    if (oldest) put({ kind: 'row', id: oldest.id })
    else title.current?.focus()
  }, [view.proposals, view.listError, put, title])
}

/** The confirmations plus the selection moves a decision causes. */
function useReviewActions({
  view,
  compact,
  put,
  onClose,
  onDecided
}: {
  view: ScheduleProposals
  /** True while the list and detail stack instead of sitting side by side. */
  compact: () => boolean
  put(target: ProposalFocus): void
  onClose: () => void
  onDecided: (outcome: 'approved' | 'rejected' | 'gone') => void
}): {
  ask: ProposalDecision | null
  request(decision: ProposalDecision): void
  cancel(): void
  back(): void
  selectRow(id: string): void
  confirm(): Promise<void>
} {
  const [ask, setAsk] = useState<ProposalDecision | null>(null)
  const ready = view.detail !== null && !view.detailLoading && view.detailError === null

  const request = (decision: ProposalDecision): void => {
    if (!ready || view.pending) return
    view.clearError()
    setAsk(decision)
  }

  const back = (): void => {
    const selected = view.selectedID
    view.select(null)
    if (selected !== null) put({ kind: 'row', id: selected })
  }

  const selectRow = (id: string): void => {
    view.select(id)
    if (compact()) put({ kind: 'heading', id })
  }

  const confirm = async (): Promise<void> => {
    const decision = ask
    const target = view.detail
    if (decision === null || target === null) return
    const order = view.proposals ?? []
    const at = order.findIndex((row) => row.id === target.id)
    const outcome = await view.decide(decision)
    // A failed write keeps the confirmation open with its own error.
    if (outcome.kind === 'failed') return
    setAsk(null)
    onDecided(outcome.kind)
    // Decided elsewhere: this dialog has nothing to move on to.
    if (outcome.kind === 'gone') return
    const rest = order.filter((row) => row.id !== target.id)
    const next = rest[Math.min(Math.max(at, 0), rest.length - 1)]
    if (!next) {
      onClose()
      return
    }
    view.select(compact() ? null : next.id)
    put({ kind: 'row', id: next.id })
  }

  return {
    ask,
    request,
    cancel: () => setAsk(null),
    back,
    selectRow,
    confirm
  }
}

/**
 * Review and decide one agent's proposed schedule: the pending queue beside the
 * full proposal, with create and reject each confirming what they do.
 * @chrome review - Review an agent's proposed schedule before it is created.
 * @surface schedules.proposals - Review and decide an agent's proposed schedule.
 */
export function ScheduleProposalsDialog({
  onClose,
  onDecided
}: {
  /** Close without deciding: Escape, the close button, or an empty queue. */
  onClose: () => void
  /** A decision landed; the caller refreshes its count and the schedule list. */
  onDecided: (outcome: 'approved' | 'rejected' | 'gone') => void
}): React.JSX.Element {
  const focus = useQueuedFocus()
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const compact = (): boolean => isNarrow(bodyRef.current)
  const view = useScheduleProposals(() => !compact())
  const tool = useProposalTool(view.detail?.runKind === 'tool' ? view.detail.toolID : null)
  const review = useReviewActions({ view, compact, put: focus.put, onClose, onDecided })
  const toolReady =
    view.detail?.runKind !== 'tool' ||
    (!tool.loading &&
      tool.error === null &&
      tool.tool !== null &&
      tool.tool.manifest.archivedAt === null &&
      view.detail.toolVersion === tool.tool.manifest.version)
  const stalePin =
    view.detail?.runKind === 'tool' &&
    tool.tool !== null &&
    tool.error === null &&
    view.detail.toolVersion !== tool.tool.manifest.version
  const canReject =
    view.detail !== null && !view.detailLoading && view.detailError === null && !view.pending
  const canApprove = canReject && toolReady

  useEntryFocus(view, focus.put, titleRef)

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !view.pending) onClose()
      }}
    >
      <DialogContent className="flex h-[min(88vh,56rem)] max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="shrink-0 gap-1 px-4 pt-4 pb-2 pe-10">
          <DialogTitle className="outline-none" ref={titleRef} tabIndex={-1}>
            {label('schedules.proposals.title')}
          </DialogTitle>
          <DialogDescription>{label('schedules.proposals.description')}</DialogDescription>
        </DialogHeader>
        <ProposalsBody
          view={view}
          frameRef={bodyRef}
          focus={focus}
          tool={tool}
          repinPending={view.repinPending}
          repinError={view.repinError}
          pick={review.selectRow}
          leave={review.back}
          onRepin={(version) => void view.repin(version)}
        />
        <DialogFooter className="mx-0 mb-0 shrink-0 flex-col-reverse gap-2 rounded-none border-t bg-muted px-4 py-3 sm:flex-row sm:items-center sm:justify-end">
          {stalePin ? (
            <MetaText className="sm:me-auto">
              {label('schedules.proposals.pinBlocksCreate')}
            </MetaText>
          ) : null}
          <Button variant="outline" disabled={!canReject} onClick={() => review.request('reject')}>
            {label('schedules.proposals.reject')}
          </Button>
          <Button disabled={!canApprove} onClick={() => review.request('approve')}>
            {label('schedules.proposals.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
      {review.ask !== null && view.detail !== null ? (
        <ScheduleProposalsConfirm
          decision={review.ask}
          proposal={view.detail}
          tool={tool.tool}
          pending={view.pending}
          error={view.error}
          onConfirm={() => void review.confirm()}
          onClose={review.cancel}
        />
      ) : null}
    </Dialog>
  )
}

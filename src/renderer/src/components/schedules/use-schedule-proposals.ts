import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { ScheduleProposal } from '../../../../shared/schedule-proposal-types'

/** Why a proposal's detail could not be shown: gone, or unreadable. */
export type ProposalDetailError = 'missing' | 'unreadable'

/** One reviewer decision on the selected proposal. */
export type ProposalDecision = 'approve' | 'reject'

/** What a decision did: it landed, it vanished elsewhere, or it failed. */
export type DecisionOutcome =
  { kind: 'approved' } | { kind: 'rejected' } | { kind: 'gone' } | { kind: 'failed' }

/** The pending queue, the selection, and the one guarded decision. */
export interface ScheduleProposals {
  proposals: ScheduleProposal[] | null
  listLoading: boolean
  listError: boolean
  /** Reload the queue; returns the rows when the read landed. */
  refresh(): Promise<ScheduleProposal[] | null>
  selectedID: string | null
  /** The queue row the selection came from; kept while the detail loads. */
  summary: ScheduleProposal | null
  select(id: string | null): void
  detail: ScheduleProposal | null
  detailLoading: boolean
  detailError: ProposalDetailError | null
  detailErrorMessage: string | null
  retryDetail(): void
  pending: boolean
  error: string | null
  clearError(): void
  decide(decision: ProposalDecision): Promise<DecisionOutcome>
  /** Whether a repin is in flight, and the last failure. */
  repinPending: boolean
  repinError: string | null
  /** Move a pending tool proposal onto the current version; false on failure. */
  repin(toolVersion: number): Promise<boolean>
}

/** The queue as one reducer: a read in flight, the rows, or the failure. */
interface QueueState {
  rows: ScheduleProposal[] | null
  loading: boolean
  failed: boolean
}

type QueueEvent =
  | { type: 'reading' }
  | { type: 'read'; rows: ScheduleProposal[] }
  | { type: 'readFailed' }
  | { type: 'remove'; id: string }

const EMPTY_QUEUE: QueueState = { rows: null, loading: true, failed: false }

function queueReducer(state: QueueState, event: QueueEvent): QueueState {
  switch (event.type) {
    case 'reading':
      return { ...state, loading: true }
    case 'read':
      return { rows: event.rows, loading: false, failed: false }
    case 'readFailed':
      return { ...state, loading: false, failed: true }
    case 'remove':
      return { ...state, rows: state.rows?.filter((row) => row.id !== event.id) ?? null }
  }
}

/** The selection as one reducer, so a stale read can never overwrite a newer one. */
interface DetailState {
  id: string | null
  proposal: ScheduleProposal | null
  loading: boolean
  problem: ProposalDetailError | null
  message: string | null
}

type DetailEvent =
  | { type: 'clear' }
  | { type: 'open'; id: string }
  | { type: 'loaded'; proposal: ScheduleProposal }
  | { type: 'missing' }
  | { type: 'unreadable'; message: string }

const NO_SELECTION: DetailState = {
  id: null,
  proposal: null,
  loading: false,
  problem: null,
  message: null
}

function detailReducer(state: DetailState, event: DetailEvent): DetailState {
  switch (event.type) {
    case 'clear':
      return NO_SELECTION
    case 'open':
      return { ...NO_SELECTION, id: event.id, loading: true }
    case 'loaded':
      return { ...state, proposal: event.proposal, loading: false }
    case 'missing':
      return { ...state, loading: false, problem: 'missing' }
    case 'unreadable':
      return { ...state, loading: false, problem: 'unreadable', message: event.message }
  }
}

/** Pending proposals, oldest first with the id breaking ties. */
function oldestFirst(rows: ScheduleProposal[]): ScheduleProposal[] {
  return [...rows].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}

/** The API's own message, without Electron's IPC wrapper. */
function apiMessage(caught: unknown): string {
  const message = caught instanceof Error ? caught.message : String(caught)
  return message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}

/** True when the backend says someone else already decided this proposal. */
function alreadyDecided(caught: unknown): boolean {
  return /already decided/i.test(apiMessage(caught))
}

/** The pending rows plus the one selected proposal, each read race-guarded. */
function useQueueAndSelection(isWide: () => boolean): {
  queue: QueueState
  selection: DetailState
  summary: ScheduleProposal | null
  refresh(): Promise<ScheduleProposal[] | null>
  select(id: string | null): void
  retryDetail(): void
  remove(id: string): void
} {
  const [queue, queueEvent] = useReducer(queueReducer, EMPTY_QUEUE)
  const [selection, detailEvent] = useReducer(detailReducer, NO_SELECTION)
  const queueToken = useRef(0)
  const detailToken = useRef(0)
  const chosen = useRef<string | null>(null)
  const wide = useRef(isWide)

  useEffect(() => {
    wide.current = isWide
  })

  const openDetail = useCallback((id: string): void => {
    const token = ++detailToken.current
    chosen.current = id
    detailEvent({ type: 'open', id })
    window.api
      .getScheduleProposal(id)
      .then((proposal) => {
        if (token !== detailToken.current) return
        if (proposal === null || proposal.status !== 'pending') {
          detailEvent({ type: 'missing' })
          return
        }
        detailEvent({ type: 'loaded', proposal })
      })
      .catch((caught: unknown) => {
        if (token !== detailToken.current) return
        detailEvent({ type: 'unreadable', message: apiMessage(caught) })
      })
  }, [])

  const refresh = useCallback(async (): Promise<ScheduleProposal[] | null> => {
    const token = ++queueToken.current
    queueEvent({ type: 'reading' })
    try {
      const rows = oldestFirst(await window.api.listScheduleProposals('pending'))
      if (token !== queueToken.current) return null
      queueEvent({ type: 'read', rows })
      // Never steal a selection the reviewer already made.
      if (rows.length > 0 && chosen.current === null && wide.current()) openDetail(rows[0].id)
      return rows
    } catch {
      if (token === queueToken.current) queueEvent({ type: 'readFailed' })
      return null
    }
  }, [openDetail])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return {
    queue,
    selection,
    summary:
      selection.id === null ? null : (queue.rows?.find((row) => row.id === selection.id) ?? null),
    refresh,
    select: (id) => {
      if (id !== null) {
        openDetail(id)
        return
      }
      detailToken.current += 1
      chosen.current = null
      detailEvent({ type: 'clear' })
    },
    retryDetail: () => {
      if (chosen.current !== null) openDetail(chosen.current)
    },
    remove: (id) => queueEvent({ type: 'remove', id })
  }
}

/** Approve or reject the selected proposal, verifying a null approval first. */
function useProposalDecision({
  proposal,
  refresh,
  retryDetail,
  remove
}: {
  proposal: ScheduleProposal | null
  refresh(): Promise<ScheduleProposal[] | null>
  retryDetail(): void
  remove(id: string): void
}): {
  pending: boolean
  error: string | null
  clearError(): void
  decide(decision: ProposalDecision): Promise<DecisionOutcome>
} {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)

  const clearError = useCallback((): void => {
    setError(null)
  }, [])

  const decide = useCallback(
    async (decision: ProposalDecision): Promise<DecisionOutcome> => {
      if (proposal === null || inFlight.current) return { kind: 'failed' }
      const failure = label(
        decision === 'approve'
          ? 'schedules.proposals.createError'
          : 'schedules.proposals.rejectError'
      )
      inFlight.current = true
      setPending(true)
      setError(null)
      try {
        const result = await window.api.decideScheduleProposal({ id: proposal.id, decision })
        // A rejection answers null by design; only approval must return a schedule.
        if (decision === 'approve' && result === null) {
          const fresh = await window.api.getScheduleProposal(proposal.id).catch(() => undefined)
          if (fresh === undefined || fresh?.status === 'pending') {
            setError(failure)
            return { kind: 'failed' }
          }
          await refresh()
          retryDetail()
          return { kind: 'gone' }
        }
        remove(proposal.id)
        void refresh()
        return { kind: decision === 'approve' ? 'approved' : 'rejected' }
      } catch (caught) {
        // "Already decided" is not a failed write: verify before reporting it.
        const message = apiMessage(caught)
        if (alreadyDecided(caught)) {
          const fresh = await window.api.getScheduleProposal(proposal.id).catch(() => undefined)
          if (fresh !== undefined && (fresh === null || fresh.status !== 'pending')) {
            await refresh()
            retryDetail()
            return { kind: 'gone' }
          }
        }
        setError(message ? `${failure} ${message}` : failure)
        return { kind: 'failed' }
      } finally {
        inFlight.current = false
        setPending(false)
      }
    },
    [proposal, refresh, retryDetail, remove]
  )

  return { pending, error, clearError, decide }
}

/** Move a pending tool proposal onto the current version after validating it. */
function useProposalRepin({
  proposal,
  refresh,
  retryDetail
}: {
  proposal: ScheduleProposal | null
  refresh(): Promise<ScheduleProposal[] | null>
  retryDetail(): void
}): {
  repinPending: boolean
  repinError: string | null
  repin(toolVersion: number): Promise<boolean>
} {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)

  const repin = useCallback(
    async (toolVersion: number): Promise<boolean> => {
      if (proposal === null || proposal.runKind !== 'tool' || inFlight.current) return false
      const failure = label('schedules.proposals.repinError')
      inFlight.current = true
      setPending(true)
      setError(null)
      try {
        await window.api.repinScheduleProposal({ id: proposal.id, toolVersion })
        retryDetail()
        await refresh()
        return true
      } catch (caught) {
        const message = apiMessage(caught)
        setError(message ? `${failure} ${message}` : failure)
        return false
      } finally {
        inFlight.current = false
        setPending(false)
      }
    },
    [proposal, refresh, retryDetail]
  )

  return { repinPending: pending, repinError: error, repin }
}

/**
 * The review dialog's data: the pending queue, the selected proposal, and the
 * one decision that writes it. A wide dialog opens on the oldest proposal.
 */
export function useScheduleProposals(isWide: () => boolean): ScheduleProposals {
  const view = useQueueAndSelection(isWide)
  const decisions = useProposalDecision({
    proposal: view.selection.proposal,
    refresh: view.refresh,
    retryDetail: view.retryDetail,
    remove: view.remove
  })
  const repins = useProposalRepin({
    proposal: view.selection.proposal,
    refresh: view.refresh,
    retryDetail: view.retryDetail
  })

  return {
    proposals: view.queue.rows,
    listLoading: view.queue.loading,
    listError: view.queue.failed,
    refresh: view.refresh,
    selectedID: view.selection.id,
    summary: view.summary,
    select: view.select,
    detail: view.selection.proposal,
    detailLoading: view.selection.loading,
    detailError: view.selection.problem,
    detailErrorMessage: view.selection.message,
    retryDetail: view.retryDetail,
    pending: decisions.pending,
    error: decisions.error,
    clearError: decisions.clearError,
    decide: decisions.decide,
    repinPending: repins.repinPending,
    repinError: repins.repinError,
    repin: repins.repin
  }
}

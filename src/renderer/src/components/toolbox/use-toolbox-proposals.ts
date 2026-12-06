import { useCallback, useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { ToolDetail, ToolProposal, ToolProposalSummary } from '../../../../shared/tool-types'
import { safeErrorMessage } from './toolbox-form'

/** Why a proposal's detail could not be shown: gone, or unreadable. */
export type ProposalDetailError = 'missing' | 'unreadable'

/** The pending queue, oldest first, with its reload. */
export interface ProposalList {
  proposals: ToolProposalSummary[] | null
  listLoading: boolean
  listError: boolean
  refresh(): Promise<ToolProposalSummary[] | null>
}

/** One selected proposal, its code, and the current tool a version would sit on. */
export interface ProposalSelection {
  selectedID: string | null
  /** The code-free row the selection came from; kept while the detail loads. */
  summary: ToolProposalSummary | null
  select(id: string | null): void
  detail: ToolProposal | null
  detailLoading: boolean
  detailError: ProposalDetailError | null
  detailErrorMessage: string | null
  /** The tool as it stands now; null when unknown or still loading. */
  current: ToolDetail | null
  currentLoading: boolean
  /** True when the current tool could not be read, so approval is unsafe. */
  currentUnverified: boolean
  reloadCurrent(): void
  retryDetail(): void
}

/** One reviewer decision on the selected proposal. */
export type ProposalDecision = 'approve' | 'reject'

/** What a decision did: it landed, it vanished elsewhere, or it failed. */
export type DecisionOutcome =
  { kind: 'approved' } | { kind: 'rejected' } | { kind: 'gone' } | { kind: 'failed' }

/** The in-flight decision and its retained error. */
export interface ProposalDecisions {
  pending: boolean
  error: string | null
  clearError(): void
  decide(decision: ProposalDecision): Promise<DecisionOutcome>
}

/** Everything the review dialog reads and calls. */
export interface ToolboxProposals extends ProposalList, ProposalSelection, ProposalDecisions {}

/** Pending proposals, oldest first with the id breaking ties. */
function oldestFirst(rows: ToolProposalSummary[]): ToolProposalSummary[] {
  return [...rows].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}

/** The pending rows, their reload, and a decided row removed without a fetch. */
function usePendingList(): ProposalList & { remove(id: string): void } {
  const [proposals, setProposals] = useState<ToolProposalSummary[] | null>(null)
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(false)
  const token = useRef(0)

  const refresh = useCallback(async (): Promise<ToolProposalSummary[] | null> => {
    const request = ++token.current
    setListLoading(true)
    try {
      const rows = await window.api.listToolProposals('pending')
      if (request !== token.current) return null
      const sorted = oldestFirst(rows)
      setProposals(sorted)
      setListError(false)
      setListLoading(false)
      return sorted
    } catch {
      if (request !== token.current) return null
      setListError(true)
      setListLoading(false)
      return null
    }
  }, [])

  const remove = useCallback((id: string): void => {
    setProposals((rows) => rows?.filter((row) => row.id !== id) ?? rows)
  }, [])

  return { proposals, listLoading, listError, refresh, remove }
}

/** The tool a version proposal was based on; a miss is what blocks approval. */
function useCurrentTool(): {
  current: ToolDetail | null
  currentLoading: boolean
  currentUnverified: boolean
  load(toolID: string, cancelled: () => boolean): void
  reset(): void
} {
  const [current, setCurrent] = useState<ToolDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [unverified, setUnverified] = useState(false)
  const token = useRef(0)

  const reset = useCallback((): void => {
    token.current += 1
    setCurrent(null)
    setLoading(false)
    setUnverified(false)
  }, [])

  const load = useCallback((toolID: string, cancelled: () => boolean): void => {
    const request = ++token.current
    setLoading(true)
    setCurrent(null)
    setUnverified(false)
    window.api
      .getTool(toolID)
      .then((value) => {
        if (request !== token.current || cancelled()) return
        setLoading(false)
        if (value === null) {
          setUnverified(true)
          return
        }
        setCurrent(value)
      })
      .catch(() => {
        if (request !== token.current || cancelled()) return
        setLoading(false)
        setUnverified(true)
      })
  }, [])

  return { current, currentLoading: loading, currentUnverified: unverified, load, reset }
}

/** The detail half: one selection, its reads, and the tokens guarding them. */
function useProposalDetail(currentTool: ReturnType<typeof useCurrentTool>): {
  selectedID: string | null
  detail: ToolProposal | null
  detailLoading: boolean
  detailError: ProposalDetailError | null
  detailErrorMessage: string | null
  idle(): boolean
  clear(): void
  load(id: string): void
  retry(): void
} {
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const [detail, setDetail] = useState<ToolProposal | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<ProposalDetailError | null>(null)
  const [detailErrorMessage, setDetailErrorMessage] = useState<string | null>(null)
  const token = useRef(0)
  const selected = useRef<string | null>(null)
  const { reset, load: loadCurrent } = currentTool

  const clear = useCallback((): void => {
    token.current += 1
    selected.current = null
    setSelectedID(null)
    setDetail(null)
    setDetailLoading(false)
    setDetailError(null)
    setDetailErrorMessage(null)
    reset()
  }, [reset])

  const load = useCallback(
    (id: string): void => {
      const request = ++token.current
      selected.current = id
      setSelectedID(id)
      setDetail(null)
      setDetailError(null)
      setDetailErrorMessage(null)
      setDetailLoading(true)
      reset()
      window.api
        .getToolProposal(id)
        .then((value) => {
          if (request !== token.current) return
          setDetailLoading(false)
          if (value === null || value.status !== 'pending') {
            setDetailError('missing')
            return
          }
          setDetail(value)
          if (value.kind === 'version') {
            loadCurrent(value.toolID, () => request !== token.current)
          }
        })
        .catch((failure: unknown) => {
          if (request !== token.current) return
          setDetailLoading(false)
          setDetailErrorMessage(safeErrorMessage(failure))
          setDetailError('unreadable')
        })
    },
    [loadCurrent, reset]
  )

  const retry = useCallback((): void => {
    if (selected.current !== null) load(selected.current)
  }, [load])

  const idle = useCallback((): boolean => selected.current === null, [])

  return {
    selectedID,
    detail,
    detailLoading,
    detailError,
    detailErrorMessage,
    idle,
    clear,
    load,
    retry
  }
}

/** Approve or reject, verifying a null result before it counts as success. */
function useProposalDecision({
  detail,
  refresh,
  remove,
  reselect,
  approveBlocked
}: {
  detail: ToolProposal | null
  refresh(): Promise<ToolProposalSummary[] | null>
  remove(id: string): void
  reselect(id: string): void
  /** True while a version's current tool is still loading or could not be read. */
  approveBlocked: () => boolean
}): ProposalDecisions {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)

  const clearError = useCallback((): void => {
    setError(null)
  }, [])

  const decide = useCallback(
    async (decision: ProposalDecision): Promise<DecisionOutcome> => {
      if (!detail || busy.current) return { kind: 'failed' }
      // An unchecked version is not approvable: the stored version decides, and
      // writing on a guess would overwrite someone else's newer code.
      if (decision === 'approve' && detail.kind === 'version' && approveBlocked()) {
        setError(label('toolbox.proposals.versionUnverified'))
        return { kind: 'failed' }
      }
      busy.current = true
      setPending(true)
      setError(null)
      const failure =
        decision === 'approve'
          ? label('toolbox.proposals.approveError')
          : label('toolbox.proposals.rejectError')
      try {
        const result = await window.api.decideToolProposal({ id: detail.id, decision })
        if (decision === 'approve' && result === null) {
          // A null manifest is not an approval: only the stored status decides.
          const fresh = await window.api.getToolProposal(detail.id).catch(() => undefined)
          if (fresh === undefined || fresh?.status === 'pending') {
            setError(failure)
            return { kind: 'failed' }
          }
          await refresh()
          reselect(detail.id)
          return { kind: 'gone' }
        }
        // Drop the row at once, then reconcile with the backend.
        remove(detail.id)
        void refresh()
        return { kind: decision === 'approve' ? 'approved' : 'rejected' }
      } catch (caught) {
        const message = safeErrorMessage(caught)
        // "Already decided" is not a failed write: verify before reporting it.
        if (/already decided/i.test(message)) {
          const fresh = await window.api.getToolProposal(detail.id).catch(() => undefined)
          if (fresh !== undefined && (fresh === null || fresh.status !== 'pending')) {
            await refresh()
            reselect(detail.id)
            return { kind: 'gone' }
          }
        }
        setError(`${failure} ${message}`.trim())
        return { kind: 'failed' }
      } finally {
        busy.current = false
        setPending(false)
      }
    },
    [detail, refresh, remove, reselect, approveBlocked]
  )

  return { pending, error, clearError, decide }
}

/**
 * The review dialog's data: the pending list, the selected proposal with its
 * code, the current tool behind a version, and the one guarded decision.
 */
export function useToolboxProposals(isWide: () => boolean): ToolboxProposals {
  const list = usePendingList()
  const currentTool = useCurrentTool()
  const detail = useProposalDetail(currentTool)
  const wide = useRef(isWide)

  useEffect(() => {
    wide.current = isWide
  })

  const { refresh: loadRows, remove } = list
  const { load, clear, idle, retry } = detail
  const refresh = useCallback(async (): Promise<ToolProposalSummary[] | null> => {
    const sorted = await loadRows()
    // A wide dialog opens on the oldest proposal, never stealing a selection.
    if (sorted !== null && idle() && wide.current() && sorted.length > 0) {
      load(sorted[0].id)
    }
    return sorted
  }, [loadRows, idle, load])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const approveBlocked = useCallback(
    (): boolean =>
      detail.detail?.kind === 'version' &&
      (currentTool.currentLoading || currentTool.currentUnverified),
    [detail.detail, currentTool.currentLoading, currentTool.currentUnverified]
  )

  const decisions = useProposalDecision({
    detail: detail.detail,
    refresh,
    remove,
    reselect: retry,
    approveBlocked
  })

  const select = useCallback(
    (id: string | null): void => {
      if (id === null) clear()
      else load(id)
    },
    [clear, load]
  )

  const summary =
    detail.selectedID === null
      ? null
      : (list.proposals?.find((row) => row.id === detail.selectedID) ?? null)

  return {
    proposals: list.proposals,
    listLoading: list.listLoading,
    listError: list.listError,
    refresh,
    selectedID: detail.selectedID,
    summary,
    select,
    detail: detail.detail,
    detailLoading: detail.detailLoading,
    detailError: detail.detailError,
    detailErrorMessage: detail.detailErrorMessage,
    current: currentTool.current,
    currentLoading: currentTool.currentLoading,
    currentUnverified: currentTool.currentUnverified,
    reloadCurrent: () => {
      if (detail.detail !== null && detail.detail.kind === 'version') {
        currentTool.load(detail.detail.toolID, () => false)
      }
    },
    retryDetail: retry,
    pending: decisions.pending,
    error: decisions.error,
    clearError: decisions.clearError,
    decide: decisions.decide
  }
}

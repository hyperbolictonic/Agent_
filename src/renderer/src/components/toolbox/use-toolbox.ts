import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  CreateToolInput,
  ToolDetail,
  ToolManifest,
  ToolMatch,
  ToolRunResult,
  ToolSummary,
  UpdateToolInput
} from '../../../../shared/tool-types'
import { useToolboxRunStore } from '@/stores/toolbox-run-store'
import { safeErrorMessage } from './toolbox-form'

/** Why a tool's detail could not be shown. */
export type ToolboxDetailError = 'missing' | 'unreadable'

/** The list half: every summary and the archived toggle. */
interface ToolList {
  tools: ToolSummary[] | null
  loading: boolean
  loadError: boolean
  includeArchived: boolean
  setIncludeArchived(includeArchived: boolean): void
  refresh(): Promise<ToolSummary[] | null>
}

/** The detail half: one selection and the detail request guarding it. */
interface ToolSelection {
  selectedID: string | null
  select(id: string | null): void
  detail: ToolDetail | null
  detailLoading: boolean
  detailError: ToolboxDetailError | null
  detailErrorMessage: string | null
  reloadDetail(): void
}

/** The list, the selection, and the one detail request each, with stale guards. */
export interface Toolbox extends ToolList, ToolSelection {
  create(input: CreateToolInput): Promise<ToolManifest>
  update(input: UpdateToolInput): Promise<ToolManifest>
  archive(id: string): Promise<ToolManifest>
  restore(id: string): Promise<ToolManifest>
}

/** Fetch the summaries; earlier rows stay visible when a refresh fails. */
function useToolList(): ToolList {
  const [tools, setTools] = useState<ToolSummary[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [includeArchived, setIncludeArchived] = useState(false)
  const token = useRef(0)

  const refresh = useCallback(async (): Promise<ToolSummary[] | null> => {
    const request = ++token.current
    setLoading(true)
    try {
      // Archived summaries are always loaded so the empty check can tell an
      // empty toolbox from a list whose only tools are hidden.
      const list = await window.api.listTools(true)
      if (request !== token.current) return null
      setTools(list)
      setLoadError(false)
      setLoading(false)
      return list
    } catch {
      if (request !== token.current) return null
      setLoadError(true)
      setLoading(false)
      return null
    }
  }, [])

  return { tools, loading, loadError, includeArchived, setIncludeArchived, refresh }
}

/** How long the query has to settle before it is sent to the ranked search. */
const SEARCH_DEBOUNCE_MS = 250

/** Ranked matches for the current filters, and progress for the list. */
export interface ToolSearch {
  /** The most recent ranked answer; the previous one stays up while a newer query runs. */
  hits: ToolMatch[] | null
  searching: boolean
  failed: boolean
}

/**
 * Ranked discovery for a non-empty query. The service decides the order and
 * the match reasons; the previous answer stays on screen while a newer one is
 * in flight, and a failure leaves it in place. Answers are tagged with the
 * request that produced them, so a slow earlier query cannot overwrite a newer
 * one.
 */
export function useToolSearch(
  query: string,
  category: string,
  tags: string[],
  includeArchived: boolean
): ToolSearch {
  const needle = query.trim()
  const key =
    needle === ''
      ? ''
      : [needle, category, tags.join(','), includeArchived ? '1' : '0'].join('\u0000')
  const [hits, setHits] = useState<ToolMatch[] | null>(null)
  const [done, setDone] = useState<{ key: string; ok: boolean } | null>(null)

  useEffect(() => {
    if (key === '') return
    let cancelled = false
    const timer = setTimeout(() => {
      window.api
        .searchTools({
          query: needle,
          ...(category === '' ? {} : { category }),
          ...(tags.length === 0 ? {} : { tags }),
          includeArchived
        })
        .then((list) => {
          if (cancelled) return
          setHits(list)
          setDone({ key, ok: true })
        })
        .catch(() => {
          if (cancelled) return
          setDone({ key, ok: false })
        })
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key, needle, category, tags, includeArchived])

  return {
    hits: key === '' ? null : hits,
    searching: key !== '' && done?.key !== key,
    failed: key !== '' && done?.key === key && done.ok === false
  }
}

/** Select one tool and request its detail, ignoring slower earlier answers. */
function useToolSelection(): ToolSelection {
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const [detail, setDetail] = useState<ToolDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<ToolboxDetailError | null>(null)
  const [detailErrorMessage, setDetailErrorMessage] = useState<string | null>(null)
  const token = useRef(0)

  const loadDetail = useCallback((id: string): void => {
    const request = ++token.current
    setDetail(null)
    setDetailError(null)
    setDetailErrorMessage(null)
    setDetailLoading(true)
    window.api
      .getTool(id)
      .then((value) => {
        if (request !== token.current) return
        setDetailLoading(false)
        if (value === null) {
          setDetailError('missing')
          return
        }
        setDetail(value)
      })
      .catch((error: unknown) => {
        if (request !== token.current) return
        setDetailLoading(false)
        setDetailErrorMessage(safeErrorMessage(error))
        setDetailError('unreadable')
      })
  }, [])

  const select = useCallback(
    (id: string | null): void => {
      setSelectedID(id)
      if (id !== null) {
        loadDetail(id)
        return
      }
      token.current += 1
      setDetail(null)
      setDetailLoading(false)
      setDetailError(null)
      setDetailErrorMessage(null)
    },
    [loadDetail]
  )

  const reloadDetail = useCallback((): void => {
    if (selectedID !== null) loadDetail(selectedID)
  }, [selectedID, loadDetail])

  return {
    selectedID,
    select,
    detail,
    detailLoading,
    detailError,
    detailErrorMessage,
    reloadDetail
  }
}

/**
 * One home for Toolbox data: the list loads once on mount, and every request
 * carries a token so a slow response can never replace newer state.
 */
export function useToolbox(): Toolbox {
  const list = useToolList()
  const selection = useToolSelection()
  const { refresh } = list

  useEffect(() => {
    void refresh()
  }, [refresh])

  return {
    ...list,
    ...selection,
    create: (input) => window.api.createTool(input),
    update: (input) => window.api.updateTool(input),
    archive: (id) => window.api.archiveTool(id),
    restore: (id) => window.api.restoreTool(id)
  }
}

/** Run state and the guarded run call, keyed by tool id. */
export interface ToolRuns {
  pending(id: string | null): boolean
  results(id: string | null): ToolRunResult[]
  error(id: string | null): string | null
  /** Start a run unless that tool already has one in flight. */
  run(id: string, input: unknown): Promise<void>
}

/**
 * Read the module-scope run store. Run state lives outside React so a slow run
 * keeps its guard and results when the Toolbox page unmounts; this hook only
 * mirrors the store and reports the current selection to it.
 */
export function useToolRuns(selectedID: string | null): ToolRuns {
  const runs = useToolboxRunStore((state) => state.runs)

  useLayoutEffect(() => {
    useToolboxRunStore.getState().select(selectedID)
  }, [selectedID])

  return {
    pending: (id) => (id === null ? false : (runs[id]?.pending ?? false)),
    results: (id) => (id === null ? [] : (runs[id]?.results ?? [])),
    error: (id) => (id === null ? null : (runs[id]?.error ?? null)),
    run: (id, input) => useToolboxRunStore.getState().run(id, input)
  }
}

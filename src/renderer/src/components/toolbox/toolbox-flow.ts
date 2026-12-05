import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { ToolSummary } from '../../../../shared/tool-types'
import { useToolSearch, type Toolbox } from './use-toolbox'
import { safeErrorMessage } from './toolbox-form'
import type { ToolboxFilterProps } from './toolbox-list'
import { filterTools, tagCounts } from './toolbox-taxonomy'

/** Where focus should land once the next render has produced the element. */
export type FocusTarget =
  | { kind: 'heading'; id: string }
  | { kind: 'row'; id: string }
  | { kind: 'new' }
  | { kind: 'edit' }
  | { kind: 'restore' }

/**
 * The width below which the split shows one pane at a time. Kept in step with
 * the `@min-[860px]` container variants on the panes.
 */
export const SPLIT_BREAKPOINT_PX = 860

/**
 * Whether the split's own container is too narrow for two panes. Read when a
 * selection happens, so the same workspace answers correctly in Settings (a
 * narrower container) and on the full-width shortcut page.
 */
export function isNarrowSplit(ref: React.RefObject<HTMLElement | null>): boolean {
  const width = ref.current?.clientWidth
  return width !== undefined && width > 0 && width < SPLIT_BREAKPOINT_PX
}

/**
 * Queue a focus target and apply it after a render; an element that is not
 * mounted yet (a detail still loading) is retried on the next render.
 */
export function usePendingFocus(
  headingRef: React.RefObject<HTMLHeadingElement | null>,
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>,
  newToolRef: React.RefObject<HTMLButtonElement | null>,
  editRef: React.RefObject<HTMLButtonElement | null>,
  restoreRef: React.RefObject<HTMLButtonElement | null>
): (target: FocusTarget) => void {
  const pending = useRef<FocusTarget | null>(null)
  useEffect(() => {
    const target = pending.current
    if (!target) return
    if (target.kind === 'heading') {
      const heading = headingRef.current
      // A heading left over from the previously selected tool is not this
      // target: wait for the render that belongs to the new id.
      if (!heading || heading.dataset.toolId !== target.id) return
      pending.current = null
      heading.focus()
      return
    }
    if (target.kind === 'row') {
      const row = rowRefs.current.get(target.id)
      pending.current = null
      ;(row ?? newToolRef.current)?.focus()
      return
    }
    const element =
      target.kind === 'new'
        ? newToolRef.current
        : target.kind === 'edit'
          ? editRef.current
          : restoreRef.current
    if (!element || element.disabled) return
    pending.current = null
    element.focus()
  })
  return (target) => {
    pending.current = target
  }
}

/** Selection handlers that move focus with the responsive panes. */
export function useToolboxNavigation(
  toolbox: Toolbox,
  narrow: () => boolean,
  requestFocus: (target: FocusTarget) => void
): { select(id: string): void; back(): void } {
  const select = (id: string): void => {
    toolbox.select(id)
    if (narrow()) requestFocus({ kind: 'heading', id })
  }
  const back = (): void => {
    const id = toolbox.selectedID
    toolbox.select(null)
    if (id !== null) requestFocus({ kind: 'row', id })
  }
  return { select, back }
}

/**
 * The list's filters: search, category, tag chips and the archived toggle,
 * plus the rows they produce. A live query asks the service for a ranking and
 * the previous answer stays up until the next one lands.
 */
export function useToolboxFilters(toolbox: Toolbox): ToolboxFilterProps {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const { tools, includeArchived } = toolbox
  const search = useToolSearch(query, category, tags, includeArchived)
  // The queryless rows are what stays visible while a search is in flight, and
  // what the list falls back to once the query is cleared.
  const localRows = filterTools(tools ?? [], includeArchived, '', category, tags)
  return {
    visible:
      query.trim() !== '' && search.hits !== null
        ? search.hits.map((match) => match.summary)
        : localRows,
    query,
    category,
    tags,
    tagOptions: tagCounts(tools ?? [], includeArchived),
    includeArchived,
    searching: search.searching,
    searchFailed: search.failed,
    onQueryChange: setQuery,
    onCategoryChange: setCategory,
    onToggleArchived: () => toolbox.setIncludeArchived(!includeArchived),
    onToggleTag: (tag) =>
      setTags((current) =>
        current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]
      ),
    onClearTags: () => setTags([])
  }
}

/** The archive/restore dialog's current state and actions. */
export interface ConfirmFlow {
  mode: 'archive' | 'restore' | null
  pending: boolean
  error: string | null
  open(mode: 'archive' | 'restore'): void
  close(): void
  confirm(): void
}

/** Archive or restore the selected tool, then refetch and move focus. */
export function useToolboxConfirm(
  toolbox: Toolbox,
  visible: ToolSummary[],
  query: string,
  category: string,
  tags: string[],
  requestFocus: (target: FocusTarget) => void
): ConfirmFlow {
  const [mode, setMode] = useState<'archive' | 'restore' | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const open = (next: 'archive' | 'restore'): void => {
    setError(null)
    setMode(next)
  }

  const close = (): void => {
    if (pending) return
    setMode(null)
    setError(null)
  }

  const confirm = async (): Promise<void> => {
    const detail = toolbox.detail
    const target = mode
    if (!detail || !target || pending) return
    const id = detail.manifest.id
    const index = visible.findIndex((tool) => tool.id === id)
    const includeArchived = toolbox.includeArchived
    setPending(true)
    setError(null)
    try {
      if (target === 'archive') await toolbox.archive(id)
      else await toolbox.restore(id)
      setMode(null)
      if (target === 'archive' && !includeArchived) {
        // The archived row disappears from view: select nothing and hand focus
        // to the nearest remaining row, or to New tool when none is left.
        const next = await toolbox.refresh()
        toolbox.select(null)
        const shown = filterTools(next ?? [], includeArchived, query, category, tags)
        const neighbour = shown[Math.min(Math.max(index, 0), shown.length - 1)]
        requestFocus(neighbour ? { kind: 'row', id: neighbour.id } : { kind: 'new' })
      } else {
        await toolbox.refresh()
        toolbox.reloadDetail()
        requestFocus({ kind: target === 'archive' ? 'restore' : 'edit' })
      }
    } catch (failure) {
      setError(`${label('toolbox.updateError')} ${safeErrorMessage(failure)}`)
    } finally {
      setPending(false)
    }
  }

  return { mode, pending, error, open, close, confirm: () => void confirm() }
}

import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { ToolSummary } from '../../../../shared/tool-types'
import type { Toolbox } from './use-toolbox'
import { safeErrorMessage } from './toolbox-form'
import { filterTools } from './toolbox-taxonomy'

/** Where focus should land once the next render has produced the element. */
export type FocusTarget =
  | { kind: 'heading'; id: string }
  | { kind: 'row'; id: string }
  | { kind: 'new' }
  | { kind: 'edit' }
  | { kind: 'restore' }

/** Below 960px only one pane is shown, so focus has to move with it. */
export function useNarrow(): boolean {
  const query = '(max-width: 959px)'
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = (): void => setNarrow(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return narrow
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
  narrow: boolean,
  requestFocus: (target: FocusTarget) => void
): { select(id: string): void; back(): void } {
  const select = (id: string): void => {
    toolbox.select(id)
    if (narrow) requestFocus({ kind: 'heading', id })
  }
  const back = (): void => {
    const id = toolbox.selectedID
    toolbox.select(null)
    if (id !== null) requestFocus({ kind: 'row', id })
  }
  return { select, back }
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
        const shown = filterTools(next ?? [], includeArchived, query, category)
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

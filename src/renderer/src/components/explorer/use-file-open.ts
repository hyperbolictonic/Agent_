import { useCallback, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { TreeTarget } from './target'

/** The OS action currently in flight for one surface. */
export type OsPending = 'open' | 'reveal'

/** The last OS-action failure on one surface, naming the affected item. */
export interface OsActionError {
  name: string
  message: string
}

/** Open and reveal a workspace file through the OS, with pending and errors. */
export interface FileOsActions {
  pending: OsPending | null
  error: OsActionError | null
  open(path: string, name: string): Promise<void>
  reveal(path: string, name: string): Promise<void>
  clearError(): void
}

/**
 * When to use: a viewer header or tree surface needs Open / Open file
 * location. Pending state blocks repeat clicks on the same surface, and
 * failures name the item; the renderer never sees an absolute path.
 */
export function useFileOsActions(target: TreeTarget): FileOsActions {
  const [state, setState] = useState<{
    pending: OsPending | null
    error: { target: TreeTarget; name: string; message: string } | null
  }>({ pending: null, error: null })
  // One OS call at a time; overlapping requests would clear each other's state.
  const busy = useRef(false)

  const run = useCallback(
    async (kind: OsPending, path: string, name: string) => {
      if (busy.current) return
      busy.current = true
      setState({ pending: kind, error: null })
      try {
        if (kind === 'open') await window.api.openWorkspaceFile({ ...target, path })
        else await window.api.revealWorkspaceItem({ ...target, path })
        setState({ pending: null, error: null })
      } catch {
        setState({
          pending: null,
          error: {
            target,
            name,
            message: label(kind === 'open' ? 'explorer.openError' : 'explorer.revealError', {
              name
            })
          }
        })
      } finally {
        busy.current = false
      }
    },
    [target]
  )

  const open = useCallback((path: string, name: string) => run('open', path, name), [run])
  const reveal = useCallback((path: string, name: string) => run('reveal', path, name), [run])
  const clearError = useCallback(() => setState((current) => ({ ...current, error: null })), [])

  return {
    pending: state.pending,
    // An error belongs to the workspace it failed on; another workspace shows none.
    error: state.error && state.error.target === target ? state.error : null,
    open,
    reveal,
    clearError
  }
}

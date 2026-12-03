import { useCallback, useState } from 'react'
import type { TerminalOpened } from '../../../../shared/terminal'
import type { FindDirection, TerminalFindResult } from './terminal-screen-find'

/** The find bar's state and actions for one terminal screen. */
export interface TerminalFind {
  open: boolean
  /** Bumped every time the terminal itself asks for the bar (Ctrl/Cmd+F). */
  request: number
  query: string
  result: TerminalFindResult
  /** The query the shown counts belong to, or null when they are stale. */
  searchedFor: string | null
  /** A screen with visible output is searchable. */
  ready: boolean
  toggle: () => void
  close: () => void
  setQuery: (value: string) => void
  previous: () => void
  next: () => void
}

/** The search a count belongs to: the session and query it ran against. */
interface Searched {
  session: TerminalOpened | null
  query: string
}

/**
 * The React side of one terminal's find bar: open state, query and counts.
 * The addon keeps the decorations; this hook only reports and closes. Opening
 * is derived, so the bar reopens on a fresh Ctrl/Cmd+F without an effect.
 */
export function useTerminalFind(input: {
  request: number
  result: TerminalFindResult
  session: TerminalOpened | null
  /** A screen is searchable once it has output or scrollback to look at. */
  ready: boolean
  search: (query: string, direction: FindDirection) => void
  clear: () => void
  focusShell: () => void
}): TerminalFind {
  const { request, result, session, ready, search, clear, focusShell } = input
  const [openIntent, setOpenIntent] = useState(false)
  // The request value at the last close; a newer request reopens the bar.
  const [closedAt, setClosedAt] = useState(0)
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState<Searched | null>(null)

  const open = openIntent || (request > 0 && request > closedAt && ready)

  const close = useCallback(() => {
    setOpenIntent(false)
    setClosedAt(request)
    clear()
    focusShell()
  }, [request, clear, focusShell])

  const toggle = useCallback(() => {
    if (open) close()
    else setOpenIntent(true)
  }, [open, close])

  const setQueryValue = useCallback(
    (value: string) => {
      setQuery(value)
      if (!value) clear()
    },
    [clear]
  )

  const run = useCallback(
    (direction: FindDirection) => {
      if (!query) return
      setSearched({ session, query })
      search(query, direction)
    },
    [query, session, search]
  )

  const previous = useCallback(() => run('previous'), [run])
  const next = useCallback(() => run('next'), [run])

  return {
    open,
    request,
    query,
    result,
    searchedFor: searched && searched.session === session ? searched.query : null,
    ready,
    toggle,
    close,
    setQuery: setQueryValue,
    previous,
    next
  }
}

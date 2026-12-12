import { useCallback, useEffect, useMemo } from 'react'
import { label } from '../../../../shared/labels'
import { useAppStore } from '@/stores/app-store'
import { useSessionTabsStore } from '@/stores/session-tabs-store'
import { findDelegationTurn } from './delegation-anchor'

/** The turn a Back request revealed, and how to report that it was reached. */
export interface TurnAnchorTarget {
  /** The spawning turn, or null when the transcript arrived without one. */
  turnID: string | null
  /** Report the reveal's outcome: scrolled to the turn, or it never rendered. */
  settle: (found: boolean) => void
}

/** What the chat pane needs to finish a Back-to-parent request. */
export interface TurnAnchorState {
  target: TurnAnchorTarget | null
  announcement: string
}

/**
 * When to use: host the Back-to-parent reveal in the chat pane. Turns the tab
 * strip's pending request into a target once the parent's transcript arrives,
 * cancels it when the user moves elsewhere, and announces the outcome politely.
 * The scrolling itself runs inside the message scroller, in `TurnAnchorReveal`.
 */
export function useTurnAnchor(): TurnAnchorState {
  const request = useSessionTabsStore((state) => state.anchor)
  const outcome = useSessionTabsStore((state) => state.anchorOutcome)
  const settleAnchor = useSessionTabsStore((state) => state.settleAnchor)
  const cancelAnchor = useSessionTabsStore((state) => state.cancelAnchor)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const sessions = useAppStore((state) => state.sessions)
  const turns = useAppStore((state) => (request ? state.turns[request.parentID] : undefined))

  // The request outlives the switch: while the child is still active the move is
  // in flight, so only a third session means the user went somewhere else.
  const away =
    request !== null && activeSessionID !== request.parentID && activeSessionID !== request.childID
  const listed = request !== null && sessions.some((item) => item.id === request.parentID)
  const waiting = request !== null && !away && listed && activeSessionID === request.parentID
  const childID = request?.childID ?? null
  const turnID = waiting && turns && childID ? findDelegationTurn(turns, childID) : null
  const token = request?.token ?? null
  // A loaded transcript with no turns at all cannot be scrolled to a turn.
  const empty = waiting && turns !== undefined && turns.length === 0

  useEffect(() => {
    if (request !== null && (away || !listed)) cancelAnchor()
  }, [request, away, listed, cancelAnchor])

  const settle = useCallback(
    (reached: boolean) => {
      if (token !== null) settleAnchor(token, reached)
    },
    [token, settleAnchor]
  )

  useEffect(() => {
    if (empty) settle(false)
  }, [empty, settle])

  const target = useMemo(() => (waiting ? { turnID, settle } : null), [waiting, turnID, settle])

  // A pending request blanks the region, so an identical outcome on the next
  // request is still a change screen readers read out.
  const announcement =
    request === null && outcome !== null
      ? label(outcome ? 'threads.anchorFound' : 'threads.anchorMissing')
      : ''

  return { target, announcement }
}

import { useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { SessionForkMode } from '../../../../shared/fork-types'
import { useAppStore } from '@/stores/app-store'
import { messageOf } from '@/stores/store-utils'

/** What a row's fork menu needs: the busy mode and the action. */
export interface SessionForkState {
  /** The mode whose fork is being prepared, or null when nothing is running. */
  forking: SessionForkMode | null
  /** Prepare a copy of the thread and open it; rejected promises are never returned. */
  start: (mode: SessionForkMode) => Promise<void>
}

/**
 * When to use: prepare a copy of a delegated thread from its row actions. A fork
 * is a root, so the copy opens as its own workspace and the thread stays put.
 * A summary that fell back to history, or a fork that could not be made, goes to
 * the app notice, because after the copy opens this row is no longer in view.
 */
export function useSessionFork(sessionID: string): SessionForkState {
  const [forking, setForking] = useState<SessionForkMode | null>(null)
  const notify = useAppStore((state) => state.notify)
  // A ref, not just the busy state, so two clicks in one batch cannot both pass.
  const running = useRef(false)

  const start = async (mode: SessionForkMode): Promise<void> => {
    if (running.current) return
    running.current = true
    setForking(mode)
    try {
      const created = await window.api.createFork({ sessionID, mode })
      const app = useAppStore.getState()
      // The list refresh lets the copy open with its own title and agent.
      await app.refreshSessions()
      await app.selectSession(created.id)
      if (created.mode !== mode) notify(label('threads.forkFallback'))
    } catch (error) {
      notify(`${label('threads.forkFailed')} ${messageOf(error)}`)
    } finally {
      running.current = false
      setForking(null)
    }
  }

  return { forking, start }
}

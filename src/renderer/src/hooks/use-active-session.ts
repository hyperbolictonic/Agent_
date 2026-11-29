import type { ChatTurn, SessionSummary } from '../../../shared/types'
import { useAppStore } from '@/stores/app-store'

const NO_TURNS: ChatTurn[] = []

/** The session the app is currently showing, if any. */
export function useActiveSession(): SessionSummary | undefined {
  const sessions = useAppStore((state) => state.sessions)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  return sessions.find((session) => session.id === activeSessionID)
}

/** The active session's chat turns, empty when nothing is open. */
export function useActiveTurns(): ChatTurn[] {
  const turns = useAppStore((state) =>
    state.activeSessionID ? state.turns[state.activeSessionID] : undefined
  )
  return turns ?? NO_TURNS
}

import type { AppState } from './app-state'
import { messageOf } from './store-utils'

/** The subset of zustand's setter a relay needs. */
type Setter = (update: (state: AppState) => Partial<AppState>) => void

/**
 * Send a prompt to another session and track its run state here.
 *
 * The target keeps its own history, so this is a conversation with that agent,
 * not a fresh dispatch. Delivery is `queue`: a working session accepts the
 * message and runs it when the current turn finishes.
 */
export async function relayToSession(set: Setter, sessionID: string, text: string): Promise<void> {
  const trimmed = text.trim()
  if (!sessionID || !trimmed) return
  set((state) => ({ run: { ...state.run, [sessionID]: 'running' }, error: null }))
  try {
    await window.api.prompt({ sessionID, text: trimmed, delivery: 'queue' })
  } catch (error) {
    set((state) => ({
      error: messageOf(error),
      run: { ...state.run, [sessionID]: 'failed' }
    }))
  }
}

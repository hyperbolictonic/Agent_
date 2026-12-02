import type { AppState } from './app-state'
import type { LinkDelivery } from './link-store'
import { messageOf } from './store-utils'

/** The session a relayed message came from. */
export interface RelayOrigin {
  id: string
  title: string
}

/** The subset of zustand's setter a relay needs. */
type Setter = (update: (state: AppState) => Partial<AppState>) => void

/**
 * Prefix a relayed message so the target can answer the session that sent it.
 * The id is what `tell_session` and `/tell` resolve, so no handle is needed.
 */
export function withOrigin(text: string, origin?: RelayOrigin): string {
  if (!origin?.id) return text
  return [
    `[from ${origin.title} (${origin.id}) via Agent_]`,
    `Reply with tell_session({ session: "${origin.id}", text }) or /tell ${origin.id} <message>.`,
    '',
    text
  ].join('\n')
}

/**
 * Send a prompt to another session and track its run state here.
 *
 * The target keeps its own history, so this is a conversation with that agent,
 * not a fresh dispatch. Delivery is `queue`: a working session accepts the
 * message and runs it when the current turn finishes.
 */
export async function relayToSession(
  set: Setter,
  sessionID: string,
  text: string,
  origin?: RelayOrigin,
  delivery: LinkDelivery = 'queue'
): Promise<void> {
  const trimmed = text.trim()
  if (!sessionID || !trimmed) return
  set((state) => ({ run: { ...state.run, [sessionID]: 'running' }, error: null }))
  try {
    await window.api.prompt({
      sessionID,
      text: withOrigin(trimmed, origin),
      delivery
    })
  } catch (error) {
    set((state) => ({
      error: messageOf(error),
      run: { ...state.run, [sessionID]: 'failed' }
    }))
  }
}

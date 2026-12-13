import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import { useActiveSession } from '@/hooks/use-active-session'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { Submission } from './session-candidates'
import { LEAD, speakAsOptions, type SpeakAsOption } from './speak-as-options'

/** Who answers the next message, plus the switch that makes it true. */
export interface SpeakAs {
  /** Empty when the session has no roster to choose from. */
  options: SpeakAsOption[]
  /** The chosen value; `LEAD` unless a specialist was picked. */
  value: string
  /** True while a run is in flight: Send is Stop, so the choice waits. */
  disabled: boolean
  choose(value: string): void
  /** Send one message, putting the session back on its lead afterwards. */
  send(text: string): Promise<void>
  /** Refuse a submission that leaves this session while a specialist is picked. */
  blocks(kind: Submission['kind']): boolean
}

/** A pick belongs to the session it was made in. */
interface SpeakAsPick {
  sessionID: string
  option: SpeakAsOption
}

/** Whether the session really moved: `setAgent` reports failure in the store. */
function switchedTo(sessionID: string, agent: string): boolean {
  const session = useAppStore.getState().sessions.find((item) => item.id === sessionID)
  return session?.agent?.toLowerCase() === agent.toLowerCase()
}

/** Switch the session's agent, or report that it did not take. */
async function switchAgent(
  sessionID: string,
  agent: string,
  setAgent: (agent: string) => Promise<void>
): Promise<boolean> {
  try {
    await setAgent(agent)
  } catch {
    return false
  }
  return switchedTo(sessionID, agent)
}

/**
 * Switch to the specialist, send, and put the session straight back on its
 * lead. The in-flight turn keeps the agent it started on.
 */
async function sendWithSpecialist(input: {
  sessionID: string
  lead: string
  target: string
  name: string
  text: string
  send: (text: string) => Promise<void>
  setAgent: (agent: string) => Promise<void>
  notify: (text: string) => void
}): Promise<void> {
  if (!(await switchAgent(input.sessionID, input.target, input.setAgent))) {
    input.notify(label('chat.replyAgent.unavailable', { name: input.name }))
    return
  }
  try {
    await input.send(input.text)
  } finally {
    await input.setAgent(input.lead)
  }
}

/** Ephemeral "who answers next" state, reset by every send and every switch. */
export function useSpeakAs(): SpeakAs {
  const session = useActiveSession()
  const chat = useChatStore((state) => state.chats.find((item) => item.sessionID === session?.id))
  const running = useAppStore((state) =>
    state.activeSessionID ? state.run[state.activeSessionID] === 'running' : false
  )
  const send = useAppStore((state) => state.send)
  const setAgent = useAppStore((state) => state.setAgent)
  const notify = useAppStore((state) => state.notify)
  const fail = useAppStore((state) => state.fail)
  const [pick, setPick] = useState<SpeakAsPick | null>(null)
  const options = speakAsOptions(chat, Boolean(session?.agent))
  const values = options.map((option) => option.value)
  const picked = pick && pick.sessionID === session?.id ? pick.option : null
  // A pick whose agent left the roster is not usable; the lead stands in for it.
  const chosen = picked && values.includes(picked.value) ? picked : null
  const gone = picked && !values.includes(picked.value) ? picked : null

  useEffect(() => {
    if (gone) notify(label('chat.replyAgent.unavailable', { name: gone.name }))
  }, [gone, notify])

  const choose = (next: string): void => {
    const option = options.find((item) => item.value === next)
    if (!option || option.value === LEAD || !session) {
      setPick(null)
      return
    }
    setPick({ sessionID: session.id, option })
    notify(label('chat.replyAgent.notice', { name: option.name }))
  }

  const speak = (text: string): Promise<void> => {
    const lead = session?.agent
    if (!session || !chosen || !lead) {
      setPick(null)
      return send(text)
    }
    // Already on that agent: nothing to switch or restore, the label stays true.
    if (chosen.value === lead) return send(text)
    const target = chosen.value
    const restored = (): void => setPick(null)
    return sendWithSpecialist({
      sessionID: session.id,
      lead,
      target,
      name: chosen.name,
      text,
      send,
      setAgent,
      notify
    }).finally(restored)
  }

  const blocks = (kind: Submission['kind']): boolean => {
    if (!chosen || kind === 'message') return false
    setPick(null)
    fail(label('chat.replyAgent.specialSubmission'))
    return true
  }

  return {
    options,
    value: chosen ? chosen.value : LEAD,
    disabled: running,
    choose,
    send: speak,
    blocks
  }
}

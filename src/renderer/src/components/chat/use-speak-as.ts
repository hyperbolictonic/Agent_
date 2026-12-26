import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { PromptFile } from '../../../../shared/prompt-types'
import { chatCandidates } from '@/components/shell/chat-candidates'
import { useActiveSession } from '@/hooks/use-active-session'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { Submission } from './session-candidates'
import { LEAD, lastTurnAgent, speakAsOptions, type SpeakAsOption } from './speak-as-options'
import { serialise } from './send-queue'

/** Sends per session, so a switch, send and restore sequence cannot interleave. */
const queues = new Map<string, Promise<unknown>>()

/** Who answers the next message, plus the switch that makes it true. */
export interface SpeakAs {
  /** Empty when the session has no roster to choose from. */
  options: SpeakAsOption[]
  /** The chosen value; `LEAD` unless a specialist was picked. */
  value: string
  /** True while a run is in flight: follow-ups stay on the lead, so the pick waits. */
  disabled: boolean
  /** False before any agent id is known, so a specialist could never be restored. */
  leadKnown: boolean
  choose(value: string): void
  /** Send one message, putting the session back on its lead afterwards. */
  send(text: string, files?: PromptFile[]): Promise<void>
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

/** Put the session back on its lead, saying so when that does not take. */
async function restoreLead(input: {
  sessionID: string
  lead: string
  setAgent: (agent: string) => Promise<void>
  notify: (text: string) => void
}): Promise<void> {
  const restored = await switchAgent(input.sessionID, input.lead, input.setAgent)
  if (!restored) input.notify(label('chat.replyAgent.restoreFailed'))
}

/** What one message needs to reach its session, whoever answers it. */
interface SpeakSend {
  sessionID: string
  lead: string
  text: string
  files?: PromptFile[]
  send: (text: string, files?: PromptFile[]) => Promise<void>
  setAgent: (agent: string) => Promise<void>
  notify: (text: string) => void
}

/**
 * Switch to the specialist, send, and put the session straight back on its
 * lead. The in-flight turn keeps the agent it started on.
 */
async function sendWithSpecialist(
  input: SpeakSend & { target: string; name: string }
): Promise<void> {
  if (!(await switchAgent(input.sessionID, input.target, input.setAgent))) {
    input.notify(label('chat.replyAgent.unavailable', { name: input.name }))
    return
  }
  try {
    await input.send(input.text, input.files)
  } finally {
    // Restoring is part of the turn: a silent failure leaves the session on the
    // specialist while the picker says the lead is back.
    await restoreLead(input)
  }
}

/** The sequence one message runs: the lead sends it, or the specialist does. */
function speakWork(input: SpeakSend & { chosen: SpeakAsOption }): () => Promise<void> {
  if (input.chosen.value === input.lead) return () => input.send(input.text, input.files)
  return () =>
    sendWithSpecialist({
      sessionID: input.sessionID,
      lead: input.lead,
      target: input.chosen.value,
      name: input.chosen.name,
      text: input.text,
      files: input.files,
      send: input.send,
      setAgent: input.setAgent,
      notify: input.notify
    })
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
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  // The last assistant turn's agent is the only fallback that is a real runtime
  // id: a participant's handle or the chat's bot id proves nothing about what
  // OpenCode actually runs, and restoring to either would be a silent no-op.
  const fallback = useAppStore((state) =>
    lastTurnAgent(state.activeSessionID ? state.turns[state.activeSessionID] : undefined)
  )
  const lead = session?.agent || fallback
  const options = speakAsOptions(chat, chatCandidates(bots, agents, true))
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

  const speak = (text: string, files?: PromptFile[]): Promise<void> => {
    // A follow-up queues behind the running turn and stays on the lead; a
    // specialist pick only applies to a message that starts the next turn.
    if (!session || !chosen || !lead || running) {
      setPick(null)
      return send(text, files)
    }
    const sessionID = session.id
    const work = speakWork({ sessionID, lead, chosen, text, files, send, setAgent, notify })
    return serialise(queues, sessionID, work).finally(() => setPick(null))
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
    leadKnown: Boolean(lead),
    choose,
    send: speak,
    blocks
  }
}

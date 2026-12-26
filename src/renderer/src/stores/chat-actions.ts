import { withAgentContext } from '../../../shared/agent-context'
import { label } from '../../../shared/labels'
import type {
  MessageDelivery,
  PendingMessage,
  PromptFile
} from '../../../shared/prompt-types'
import type { ChatTurn } from '../../../shared/types'
import type { AppState } from './app-state'
import { messageID, messageOf } from './store-utils'

type SetState = (partial: Partial<AppState> | ((state: AppState) => Partial<AppState>)) => void
type GetState = () => AppState

/** One prompt's routing and display data, resolved before the send branches. */
interface SendInput {
  sessionID: string
  id: string
  trimmed: string
  outbound: string
  names: string[]
  files?: PromptFile[]
}

/** The prompt text the model receives, marked when a specialist wrote the prior reply. */
function outboundText(state: AppState, sessionID: string, trimmed: string): string {
  const lead = state.sessions.find((item) => item.id === sessionID)?.agent
  const prior = [...(state.turns[sessionID] ?? [])]
    .reverse()
    .find((item) => item.role === 'assistant')?.agent
  return lead && prior && prior.toLowerCase() !== lead.toLowerCase()
    ? withAgentContext(trimmed, prior)
    : trimmed
}

/** The visible names of the files a prompt carries. */
function fileNames(files: PromptFile[]): string[] {
  return files.map((file) => file.name?.trim() || label('chat.attach.unnamed'))
}

/** Send one prompt to OpenCode, with optional delivery routing. */
function sendPrompt(input: SendInput, delivery?: MessageDelivery): Promise<void> {
  return window.api.prompt({
    sessionID: input.sessionID,
    id: input.id,
    text: input.outbound,
    delivery,
    files: input.files
  })
}

/** One inbox slice with one pending message's delivery changed. */
function withDelivery(
  state: AppState,
  sessionID: string,
  inboxID: string,
  delivery: MessageDelivery
): Pick<AppState, 'inbox'> {
  return {
    inbox: {
      ...state.inbox,
      [sessionID]: (state.inbox[sessionID] ?? []).map((item) =>
        item.id === inboxID ? { ...item, delivery } : item
      )
    }
  }
}

/** Queue a follow-up behind the running turn and show it as pending. */
async function queueFollowUp(set: SetState, input: SendInput): Promise<void> {
  const pending: PendingMessage = {
    id: input.id,
    text: input.trimmed,
    delivery: 'queue',
    createdAt: Date.now(),
    ...(input.names.length > 0 ? { files: input.names } : {})
  }
  set((state) => ({
    inbox: {
      ...state.inbox,
      [input.sessionID]: [...(state.inbox[input.sessionID] ?? []), pending]
    },
    error: null
  }))
  try {
    await sendPrompt(input, 'queue')
  } catch (error) {
    set((state) => ({
      error: messageOf(error),
      inbox: {
        ...state.inbox,
        [input.sessionID]: (state.inbox[input.sessionID] ?? []).filter((item) => item.id !== input.id)
      }
    }))
  }
}

/** Append an optimistic user turn, mark the session running and send the prompt. */
async function startTurn(set: SetState, input: SendInput): Promise<void> {
  const turn: ChatTurn = {
    id: input.id,
    role: 'user',
    createdAt: Date.now(),
    parts: [{ type: 'text', id: `${input.id}:text`, text: input.trimmed, streaming: false }],
    ...(input.names.length > 0 ? { files: input.names } : {})
  }
  set((state) => ({
    turns: { ...state.turns, [input.sessionID]: [...(state.turns[input.sessionID] ?? []), turn] },
    run: { ...state.run, [input.sessionID]: 'running' },
    error: null
  }))
  try {
    await sendPrompt(input)
  } catch (error) {
    set((state) => ({
      error: messageOf(error),
      run: { ...state.run, [input.sessionID]: 'failed' }
    }))
  }
}

/** Prompt sending plus the inbox of queued follow-ups. */
export function createChatActions(
  set: SetState,
  get: GetState
): Pick<AppState, 'send' | 'loadInbox' | 'setInboxDelivery'> {
  return {
    async send(text, files = []) {
      const sessionID = get().activeSessionID
      const trimmed = text.trim()
      if (!sessionID || (!trimmed && files.length === 0)) return
      const input: SendInput = {
        sessionID,
        id: messageID(),
        trimmed,
        outbound: outboundText(get(), sessionID, trimmed),
        names: fileNames(files),
        files: files.length > 0 ? files : undefined
      }
      if (get().run[sessionID] === 'running') return queueFollowUp(set, input)
      await startTurn(set, input)
    },

    async loadInbox(sessionID) {
      try {
        const pending = await window.api.inboxMessages(sessionID)
        set((state) => {
          const known = new Set((state.turns[sessionID] ?? []).map((turn) => turn.id))
          return {
            inbox: {
              ...state.inbox,
              [sessionID]: pending.filter((item) => !known.has(item.id))
            }
          }
        })
      } catch (error) {
        set({ error: messageOf(error) })
      }
    },

    async setInboxDelivery(sessionID, inboxID, delivery: MessageDelivery) {
      const previous = get().inbox[sessionID]?.find((item) => item.id === inboxID)
      if (!previous || previous.delivery === delivery) return
      set((state) => ({ ...withDelivery(state, sessionID, inboxID, delivery), error: null }))
      try {
        await window.api.setInboxDelivery({ sessionID, inboxID, delivery })
      } catch (error) {
        set((state) => ({
          ...withDelivery(state, sessionID, inboxID, previous.delivery),
          error: messageOf(error)
        }))
      }
    }
  }
}

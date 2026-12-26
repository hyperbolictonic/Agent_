import type { AppEvent, ToolUpdate } from '../../../shared/events'
import type { PendingMessage } from '../../../shared/prompt-types'
import type { ApprovalPart, ChatTurn, ToolPart } from '../../../shared/types'

/** The run lifecycle shown for a session. */
export type RunState = 'idle' | 'running' | 'succeeded' | 'failed' | 'interrupted'

/** The slice of state the event reducer owns. */
export interface ReducerState {
  turns: Record<string, ChatTurn[]>
  run: Record<string, RunState>
  approvals: Record<string, ApprovalPart>
  inbox: Record<string, PendingMessage[]>
}

/** The active agent for the session that produced the event. */
export interface ReducerContext {
  agent?: string
}

function appendDelta(
  turns: ChatTurn[],
  messageID: string,
  delta: string,
  kind: 'text' | 'reasoning',
  agent?: string
): ChatTurn[] {
  const partID = `${messageID}:${kind}:0`
  const index = turns.findIndex((turn) => turn.id === messageID)
  if (index === -1) {
    return [
      ...turns,
      {
        id: messageID,
        role: 'assistant',
        createdAt: Date.now(),
        ...(agent ? { agent } : {}),
        parts: [{ type: kind, id: partID, text: delta, streaming: true }]
      }
    ]
  }
  const turn = turns[index]
  const parts = [...turn.parts]
  const partIndex = parts.findIndex((part) => part.id === partID)
  if (partIndex === -1) {
    parts.push({ type: kind, id: partID, text: delta, streaming: true })
  } else {
    const part = parts[partIndex]
    if (part.type === kind) {
      parts[partIndex] = { ...part, text: part.text + delta, streaming: true }
    }
  }
  return turns.map((item, position) => (position === index ? { ...turn, parts } : item))
}

function endPart(turns: ChatTurn[], messageID: string, kind: 'text' | 'reasoning'): ChatTurn[] {
  const partID = `${messageID}:${kind}:0`
  return turns.map((turn) => {
    if (turn.id !== messageID) return turn
    return {
      ...turn,
      parts: turn.parts.map((part) => {
        if (part.id !== partID) return part
        if (part.type === 'text' || part.type === 'reasoning') {
          return { ...part, streaming: false }
        }
        return part
      })
    }
  })
}

function applyTool(
  turns: ChatTurn[],
  messageID: string,
  update: ToolUpdate,
  agent?: string
): ChatTurn[] {
  const index = turns.findIndex((turn) => turn.id === messageID)
  const base: ToolPart = {
    type: 'tool',
    id: update.id,
    name: update.name ?? 'tool',
    status: update.status ?? 'running',
    input: update.input,
    output: update.output,
    error: update.error
  }
  if (index === -1) {
    return [
      ...turns,
      {
        id: messageID,
        role: 'assistant',
        createdAt: Date.now(),
        ...(agent ? { agent } : {}),
        parts: [base]
      }
    ]
  }
  const turn = turns[index]
  const partIndex = turn.parts.findIndex((part) => part.type === 'tool' && part.id === update.id)
  const parts = [...turn.parts]
  if (partIndex === -1) {
    parts.push(base)
  } else {
    const existing = parts[partIndex] as ToolPart
    parts[partIndex] = {
      ...existing,
      name: update.name ?? existing.name,
      status: update.status ?? existing.status,
      input: update.input ?? existing.input,
      output: update.output ?? existing.output,
      error: update.error ?? existing.error
    }
  }
  return turns.map((item, position) => (position === index ? { ...turn, parts } : item))
}

function withTurns(state: ReducerState, sessionID: string, turns: ChatTurn[]): ReducerState {
  return { ...state, turns: { ...state.turns, [sessionID]: turns } }
}

function withInbox(
  state: ReducerState,
  sessionID: string,
  items: PendingMessage[]
): ReducerState {
  return { ...state, inbox: { ...state.inbox, [sessionID]: items } }
}

function enqueueFollowUp(
  state: ReducerState,
  event: Extract<AppEvent, { type: 'inbox.enqueued' }>
): ReducerState {
  const inbox = state.inbox[event.sessionID] ?? []
  const turns = state.turns[event.sessionID] ?? []
  if (
    inbox.some((item) => item.id === event.inboxID) ||
    turns.some((turn) => turn.id === event.inboxID)
  ) {
    return state
  }
  const item: PendingMessage = {
    id: event.inboxID,
    text: event.message.text,
    delivery: event.delivery,
    createdAt: Date.now(),
    ...(event.message.files?.length ? { files: event.message.files } : {})
  }
  return withInbox(state, event.sessionID, [...inbox, item])
}

function changeDelivery(
  state: ReducerState,
  event: Extract<AppEvent, { type: 'inbox.delivery.changed' }>
): ReducerState {
  const inbox = state.inbox[event.sessionID] ?? []
  if (!inbox.some((item) => item.id === event.inboxID)) return state
  return withInbox(
    state,
    event.sessionID,
    inbox.map((item) =>
      item.id === event.inboxID ? { ...item, delivery: event.delivery } : item
    )
  )
}

function removeFollowUp(
  state: ReducerState,
  sessionID: string,
  inboxID: string
): { next: ReducerState; removed?: PendingMessage } {
  const inbox = state.inbox[sessionID] ?? []
  const removed = inbox.find((item) => item.id === inboxID)
  if (!removed) return { next: state }
  return {
    next: withInbox(
      state,
      sessionID,
      inbox.filter((item) => item.id !== inboxID)
    ),
    removed
  }
}

function deliverFollowUp(
  state: ReducerState,
  event: Extract<AppEvent, { type: 'inbox.delivered' }>
): ReducerState {
  const { next, removed } = removeFollowUp(state, event.sessionID, event.inboxID)
  if (!removed) return state
  const turns = state.turns[event.sessionID]
  if (!turns || turns.some((turn) => turn.id === removed.id)) return next
  const turn: ChatTurn = {
    id: removed.id,
    role: 'user',
    createdAt: removed.createdAt,
    parts: [{ type: 'text', id: `${removed.id}:text`, text: removed.text, streaming: false }],
    ...(removed.files?.length ? { files: removed.files } : {})
  }
  return withTurns(next, event.sessionID, [...turns, turn])
}

/**
 * When to use: apply one streamed OpenCode event (a turn, tool call or run
 * state) to the chat state so the transcript stays in sync while an agent works.
 */
export function applyEvent(
  state: ReducerState,
  event: AppEvent,
  context: ReducerContext = {}
): ReducerState | null {
  switch (event.type) {
    case 'text.delta':
      return withTurns(
        state,
        event.sessionID,
        appendDelta(
          state.turns[event.sessionID] ?? [],
          event.messageID,
          event.delta,
          'text',
          context.agent
        )
      )
    case 'reasoning.delta':
      return withTurns(
        state,
        event.sessionID,
        appendDelta(
          state.turns[event.sessionID] ?? [],
          event.messageID,
          event.delta,
          'reasoning',
          context.agent
        )
      )
    case 'text.ended':
      return withTurns(
        state,
        event.sessionID,
        endPart(state.turns[event.sessionID] ?? [], event.messageID, 'text')
      )
    case 'reasoning.ended':
      return withTurns(
        state,
        event.sessionID,
        endPart(state.turns[event.sessionID] ?? [], event.messageID, 'reasoning')
      )
    case 'tool.update':
      return withTurns(
        state,
        event.sessionID,
        applyTool(state.turns[event.sessionID] ?? [], event.messageID, event.part, context.agent)
      )
    case 'run.status':
      return { ...state, run: { ...state.run, [event.sessionID]: event.status } }
    case 'approval.requested':
      return {
        ...state,
        approvals: { ...state.approvals, [event.approval.id]: event.approval }
      }
    case 'approval.resolved': {
      const approvals = { ...state.approvals }
      delete approvals[event.requestID]
      return { ...state, approvals }
    }
    case 'inbox.enqueued':
      return enqueueFollowUp(state, event)
    case 'inbox.delivery.changed':
      return changeDelivery(state, event)
    case 'inbox.delivered':
      return deliverFollowUp(state, event)
    case 'inbox.cancelled':
      return removeFollowUp(state, event.sessionID, event.inboxID).next
    default:
      return null
  }
}

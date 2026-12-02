import type { AppEvent, ToolUpdate } from '../../../shared/events'
import type { ApprovalPart, ChatTurn, ToolPart } from '../../../shared/types'

/** The run lifecycle shown for a session. */
export type RunState = 'idle' | 'running' | 'succeeded' | 'failed' | 'interrupted'

/** The slice of state the event reducer owns. */
export interface ReducerState {
  turns: Record<string, ChatTurn[]>
  run: Record<string, RunState>
  approvals: Record<string, ApprovalPart>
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
    default:
      return null
  }
}

import type { AppEvent, ToolUpdate } from '../../../shared/events'
import type { ToolStatus } from '../../../shared/types'
import { textFromContent } from './content'
import { pendingContent, toDelivery } from './inbox'
import { toApprovalPart } from './session'
import type { RawEvent, RawToolState } from './types'

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined
}

function textDelta(kind: 'text' | 'reasoning', data: Record<string, unknown>): AppEvent | null {
  const sessionID = asString(data.sessionID)
  const messageID = asString(data.assistantMessageID)
  const delta = asString(data.delta)
  if (!sessionID || !messageID || delta === undefined) return null
  const ordinal = asNumber(data.ordinal) ?? 0
  if (kind === 'text') {
    return { type: 'text.delta', sessionID, messageID, ordinal, delta }
  }
  return { type: 'reasoning.delta', sessionID, messageID, ordinal, delta }
}

function textEnded(kind: 'text' | 'reasoning', data: Record<string, unknown>): AppEvent | null {
  const sessionID = asString(data.sessionID)
  const messageID = asString(data.assistantMessageID)
  if (!sessionID || !messageID) return null
  if (kind === 'text') return { type: 'text.ended', sessionID, messageID }
  return { type: 'reasoning.ended', sessionID, messageID }
}

function toolUpdate(
  data: Record<string, unknown>,
  status: ToolStatus,
  extra: Partial<ToolUpdate> = {}
): AppEvent | null {
  const sessionID = asString(data.sessionID)
  const messageID = asString(data.assistantMessageID)
  const id = asString(data.id)
  if (!sessionID || !messageID || !id) return null
  const part: ToolUpdate = { id, status, name: asString(data.name), ...extra }
  return { type: 'tool.update', sessionID, messageID, part }
}

function permissionAsked(data: Record<string, unknown>): AppEvent | null {
  const id = asString(data.id)
  const sessionID = asString(data.sessionID)
  const action = asString(data.action)
  if (!id || !sessionID || !action) return null
  return {
    type: 'approval.requested',
    approval: toApprovalPart({
      id,
      sessionID,
      action,
      resources: Array.isArray(data.resources)
        ? data.resources.filter((item): item is string => typeof item === 'string')
        : [],
      message: asString(data.message)
    })
  }
}

function permissionReplied(data: Record<string, unknown>): AppEvent | null {
  const sessionID = asString(data.sessionID)
  const requestID = asString(data.requestID)
  if (!sessionID || !requestID) return null
  return {
    type: 'approval.resolved',
    sessionID,
    requestID,
    decision: asString(data.decision) === 'reject' ? 'deny' : 'allow'
  }
}

function runStatus(
  data: Record<string, unknown>,
  status: 'running' | 'succeeded' | 'failed' | 'interrupted'
): AppEvent | null {
  const sessionID = asString(data.sessionID)
  if (!sessionID) return null
  return { type: 'run.status', sessionID, status }
}

function inboxEnqueued(data: Record<string, unknown>): AppEvent | null {
  const sessionID = asString(data.sessionID)
  const inboxID = asString(data.inboxID)
  const content = pendingContent(data.item)
  if (!sessionID || !inboxID || !content) return null
  return {
    type: 'inbox.enqueued',
    sessionID,
    inboxID,
    delivery: content.delivery,
    message: { text: content.text, ...(content.files ? { files: content.files } : {}) }
  }
}

function inboxDeliveryChanged(data: Record<string, unknown>): AppEvent | null {
  const sessionID = asString(data.sessionID)
  const inboxID = asString(data.inboxID)
  if (!sessionID || !inboxID) return null
  return {
    type: 'inbox.delivery.changed',
    sessionID,
    inboxID,
    delivery: toDelivery(data.delivery)
  }
}

function inboxRemoved(
  type: 'inbox.delivered' | 'inbox.cancelled',
  data: Record<string, unknown>
): AppEvent | null {
  const sessionID = asString(data.sessionID)
  const inboxID = asString(data.inboxID)
  if (!sessionID || !inboxID) return null
  return { type, sessionID, inboxID }
}

function toolSucceeded(data: Record<string, unknown>): AppEvent | null {
  return toolUpdate(data, 'completed', {
    output: textFromContent(data.content as RawToolState['content'])
  })
}

function toolFailed(data: Record<string, unknown>): AppEvent | null {
  const error = data.error as { message?: string } | undefined
  return toolUpdate(data, 'error', {
    error: error?.message ?? 'Tool failed',
    output: textFromContent(data.content as RawToolState['content'])
  })
}

/** Map one OpenCode event to one app event, or null when irrelevant. */
export function normalizeEvent(raw: RawEvent): AppEvent | null {
  const data = raw.data ?? {}
  switch (raw.type) {
    case 'session.text.delta':
      return textDelta('text', data)
    case 'session.text.ended':
      return textEnded('text', data)
    case 'session.reasoning.delta':
      return textDelta('reasoning', data)
    case 'session.reasoning.ended':
      return textEnded('reasoning', data)
    case 'session.tool.input.started':
    case 'session.tool.input.delta':
      return toolUpdate(data, 'streaming')
    case 'session.tool.called':
      return toolUpdate(data, 'running', { input: data.input })
    case 'session.tool.success':
      return toolSucceeded(data)
    case 'session.tool.failed':
      return toolFailed(data)
    case 'permission.asked':
      return permissionAsked(data)
    case 'permission.replied':
      return permissionReplied(data)
    case 'session.execution.started':
      return runStatus(data, 'running')
    case 'session.execution.succeeded':
      return runStatus(data, 'succeeded')
    case 'session.execution.failed':
      return runStatus(data, 'failed')
    case 'session.execution.interrupted':
      return runStatus(data, 'interrupted')
    case 'session.inbox.enqueued':
      return inboxEnqueued(data)
    case 'session.inbox.delivery.changed':
      return inboxDeliveryChanged(data)
    case 'session.inbox.delivered':
      return inboxRemoved('inbox.delivered', data)
    case 'session.inbox.cancelled':
      return inboxRemoved('inbox.cancelled', data)
    case 'session.created':
    case 'session.renamed':
    case 'session.updated':
    case 'session.deleted':
    case 'session.archived':
    case 'session.unarchived':
      return { type: 'sessions.changed' }
    default:
      return null
  }
}

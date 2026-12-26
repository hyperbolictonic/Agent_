import { stripAgentContext } from '../../../shared/agent-context'
import { label } from '../../../shared/labels'
import type { MessageDelivery, PendingMessage } from '../../../shared/prompt-types'

/** Delivery mode an inbox payload carries; steering is the server default. */
export function toDelivery(value: unknown): MessageDelivery {
  return value === 'queue' ? 'queue' : 'steer'
}

/** Names of the files carried by a prompt payload, when any. */
export function promptFileNames(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const names = value.map((entry) => {
    const record = typeof entry === 'object' && entry !== null ? (entry as { name?: unknown }) : {}
    return typeof record.name === 'string' && record.name.trim()
      ? record.name.trim()
      : label('chat.attach.unnamed')
  })
  return names.length > 0 ? names : undefined
}

/** The visible text, delivery and file names of one user inbox entry. */
export interface PendingContent {
  text: string
  delivery: MessageDelivery
  files?: string[]
}

/** Project an inbox item's content; null for non-user work like compaction. */
export function pendingContent(item: unknown): PendingContent | null {
  if (typeof item !== 'object' || item === null) return null
  const record = item as {
    type?: unknown
    delivery?: unknown
    payload?: { text?: unknown; files?: unknown }
  }
  if (record.type !== 'user') return null
  const text = typeof record.payload?.text === 'string' ? record.payload.text : ''
  const files = promptFileNames(record.payload?.files)
  return {
    text: stripAgentContext(text),
    delivery: toDelivery(record.delivery),
    ...(files ? { files } : {})
  }
}

/** Project a persisted inbox list entry into a pending follow-up. */
export function toPendingMessage(item: unknown): PendingMessage | null {
  if (typeof item !== 'object' || item === null) return null
  const content = pendingContent(item)
  if (!content) return null
  const record = item as { id?: unknown; time?: { created?: unknown } }
  if (typeof record.id !== 'string' || !record.id) return null
  const createdAt = typeof record.time?.created === 'number' ? record.time.created : Date.now()
  return { id: record.id, createdAt, ...content }
}

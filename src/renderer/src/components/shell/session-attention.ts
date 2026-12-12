import type { ApprovalPart, SessionSummary } from '../../../../shared/types'
import type { SessionAttention } from './status-mark'

/** The store slices needed to derive a session's attention state. */
export interface SessionAttentionState {
  activeSessionID: string | null
  run: Record<string, string>
  approvals: Record<string, ApprovalPart>
  lastReadAt: Record<string, number>
  finishedAt: Record<string, number>
}

/** The derived predicates and timestamps shared by the two session views. */
export interface SessionAttentionApi {
  isRunning: (session: SessionSummary) => boolean
  isUnread: (session: SessionSummary) => boolean
  failed: (session: SessionSummary) => boolean
  needsAttention: (session: SessionSummary) => boolean
  attentionOf: (session: SessionSummary) => SessionAttention | undefined
  recentAt: (session: SessionSummary) => number
  isActive: (session: SessionSummary) => boolean
}

/** Urgency rank per state; higher wins when several states are folded into one mark. */
const ATTENTION_RANK: Record<SessionAttention, number> = {
  unread: 1,
  failed: 2,
  approval: 3
}

/**
 * The most urgent state in the list, or undefined when none is set.
 * Used to fold a collapsed thread's hidden descendants into its own mark, and
 * to fold a project's sessions into its folder mark.
 */
export function worstAttention(
  attentions: (SessionAttention | undefined)[]
): SessionAttention | undefined {
  let worst: SessionAttention | undefined
  for (const attention of attentions) {
    if (attention && ATTENTION_RANK[attention] > (worst ? ATTENTION_RANK[worst] : 0)) {
      worst = attention
    }
  }
  return worst
}

/** Derive running, unread, failed, and recency from the stores' event state. */
export function sessionAttention(state: SessionAttentionState): SessionAttentionApi {
  const approvals = new Set(Object.values(state.approvals).map((item) => item.sessionID))

  const isRunning = (session: SessionSummary): boolean => state.run[session.id] === 'running'
  const isUnread = (session: SessionSummary): boolean =>
    session.id !== state.activeSessionID &&
    (state.finishedAt[session.id] ?? 0) > (state.lastReadAt[session.id] ?? 0)
  const failed = (session: SessionSummary): boolean =>
    state.run[session.id] === 'failed' || session.outcome === 'failed'
  const needsAttention = (session: SessionSummary): boolean =>
    approvals.has(session.id) || failed(session) || isUnread(session)
  const attentionOf = (session: SessionSummary): SessionAttention | undefined =>
    approvals.has(session.id)
      ? 'approval'
      : failed(session)
        ? 'failed'
        : isUnread(session)
          ? 'unread'
          : undefined

  return {
    isRunning,
    isUnread,
    failed,
    needsAttention,
    attentionOf,
    recentAt: (session) => state.finishedAt[session.id] ?? session.updatedAt,
    isActive: (session) => isRunning(session) || session.id === state.activeSessionID
  }
}

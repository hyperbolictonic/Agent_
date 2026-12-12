import { describe, expect, it } from 'vitest'
import type { ApprovalPart, SessionSummary } from '../../../../shared/types'
import { sessionAttention, worstAttention, type SessionAttentionApi } from './session-attention'

function session(id: string, updatedAt = 0): SessionSummary {
  return { id, botID: 'alpha', title: id, createdAt: 0, updatedAt }
}

function approval(sessionID: string): ApprovalPart {
  return {
    type: 'approval',
    id: `approval-${sessionID}`,
    sessionID,
    action: 'run',
    resources: []
  }
}

function state(partial: {
  activeSessionID?: string | null
  run?: Record<string, string>
  approvals?: Record<string, ApprovalPart>
  lastReadAt?: Record<string, number>
  finishedAt?: Record<string, number>
}): SessionAttentionApi {
  return sessionAttention({
    activeSessionID: partial.activeSessionID ?? null,
    run: partial.run ?? {},
    approvals: partial.approvals ?? {},
    lastReadAt: partial.lastReadAt ?? {},
    finishedAt: partial.finishedAt ?? {}
  })
}

describe('worstAttention', () => {
  it('returns undefined when the list is empty or holds only undefined', () => {
    expect(worstAttention([])).toBeUndefined()
    expect(worstAttention([undefined, undefined])).toBeUndefined()
  })

  it('keeps the only state that is set', () => {
    expect(worstAttention([undefined, 'unread', undefined])).toBe('unread')
  })

  it('ranks approval over failed over unread regardless of order', () => {
    expect(worstAttention(['unread', 'failed'])).toBe('failed')
    expect(worstAttention(['failed', 'unread'])).toBe('failed')
    expect(worstAttention(['failed', 'approval'])).toBe('approval')
    expect(worstAttention(['approval', 'failed'])).toBe('approval')
    expect(worstAttention(['unread', 'failed', 'approval'])).toBe('approval')
    expect(worstAttention(['unread', undefined, 'approval'])).toBe('approval')
  })
})

describe('sessionAttention', () => {
  it('prioritises approval over failed and unread', () => {
    const api = state({
      run: { failed: 'failed' },
      approvals: { one: approval('approved') },
      finishedAt: { unread: 10 },
      lastReadAt: {}
    })
    expect(api.attentionOf(session('approved'))).toBe('approval')
    expect(api.attentionOf(session('failed'))).toBe('failed')
    expect(api.attentionOf(session('unread'))).toBe('unread')
  })

  it('does not mark the open session unread', () => {
    const api = state({
      activeSessionID: 'open',
      lastReadAt: {},
      finishedAt: { open: 10 }
    })
    expect(api.isUnread(session('open'))).toBe(false)
    expect(api.isUnread(session('other'))).toBe(false)
  })

  it('marks a finished session unread until it is read', () => {
    const api = state({ finishedAt: { done: 20 }, lastReadAt: { done: 10 } })
    expect(api.isUnread(session('done'))).toBe(true)

    const read = state({ finishedAt: { done: 20 }, lastReadAt: { done: 30 } })
    expect(read.isUnread(session('done'))).toBe(false)
  })

  it('uses the finished time for recency and falls back to update time', () => {
    const api = state({ finishedAt: { done: 99 } })
    expect(api.recentAt(session('done', 5))).toBe(99)
    expect(api.recentAt(session('idle', 7))).toBe(7)
  })

  it('treats running or selected sessions as active', () => {
    const api = state({ activeSessionID: 'selected', run: { running: 'running' } })
    expect(api.isActive(session('selected'))).toBe(true)
    expect(api.isActive(session('running'))).toBe(true)
    expect(api.isActive(session('idle'))).toBe(false)
  })
})

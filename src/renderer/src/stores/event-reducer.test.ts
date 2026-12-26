import { describe, expect, it } from 'vitest'
import { applyEvent, type ReducerState } from './event-reducer'

const empty: ReducerState = { turns: {}, run: {}, approvals: {}, inbox: {} }

function apply(state: ReducerState, event: Parameters<typeof applyEvent>[1]): ReducerState {
  const next = applyEvent(state, event)
  if (!next) throw new Error('expected the reducer to handle the event')
  return next
}

describe('applyEvent', () => {
  it('creates an assistant turn from a text delta', () => {
    const next = apply(empty, {
      type: 'text.delta',
      sessionID: 's',
      messageID: 'm',
      ordinal: 0,
      delta: 'hi'
    })
    expect(next.turns.s).toHaveLength(1)
    expect(next.turns.s[0].parts[0]).toMatchObject({
      type: 'text',
      text: 'hi',
      streaming: true
    })
  })

  it('carries the active agent onto a live assistant turn', () => {
    const next = applyEvent(
      empty,
      {
        type: 'text.delta',
        sessionID: 's',
        messageID: 'm',
        ordinal: 0,
        delta: 'hi'
      },
      { agent: 'build' }
    )
    expect(next?.turns.s[0].agent).toBe('build')
  })

  it('appends deltas to the same text part', () => {
    const first = apply(empty, {
      type: 'text.delta',
      sessionID: 's',
      messageID: 'm',
      ordinal: 0,
      delta: 'hi'
    })
    const second = apply(first, {
      type: 'text.delta',
      sessionID: 's',
      messageID: 'm',
      ordinal: 1,
      delta: ' there'
    })
    expect(second.turns.s[0].parts[0]).toMatchObject({ text: 'hi there' })
  })

  it('merges a tool update into the existing tool part', () => {
    const started = apply(empty, {
      type: 'tool.update',
      sessionID: 's',
      messageID: 'm',
      part: { id: 't', name: 'shell', status: 'running', input: { command: 'echo hi' } }
    })
    const finished = apply(started, {
      type: 'tool.update',
      sessionID: 's',
      messageID: 'm',
      part: { id: 't', status: 'completed', output: 'hi' }
    })
    expect(finished.turns.s[0].parts[0]).toMatchObject({
      type: 'tool',
      name: 'shell',
      status: 'completed',
      output: 'hi'
    })
  })

  it('tracks and clears approvals', () => {
    const approval = {
      type: 'approval' as const,
      id: 'p',
      sessionID: 's',
      action: 'shell',
      resources: ['echo hi']
    }
    const requested = apply(empty, { type: 'approval.requested', approval })
    expect(requested.approvals.p).toEqual(approval)
    const resolved = apply(requested, {
      type: 'approval.resolved',
      sessionID: 's',
      requestID: 'p',
      decision: 'allow'
    })
    expect(resolved.approvals.p).toBeUndefined()
  })

  it('leaves connection events to the store', () => {
    expect(applyEvent(empty, { type: 'server.status', status: { status: 'connected' } })).toBeNull()
  })

  it('tracks a queued follow-up and changes its delivery', () => {
    const queued = apply(empty, {
      type: 'inbox.enqueued',
      sessionID: 's',
      inboxID: 'msg_1',
      delivery: 'queue',
      message: { text: 'follow up', files: ['notes.md'] }
    })
    expect(queued.inbox.s).toEqual([
      expect.objectContaining({
        id: 'msg_1',
        text: 'follow up',
        delivery: 'queue',
        files: ['notes.md']
      })
    ])
    expect(queued.turns.s).toBeUndefined()

    const steered = apply(queued, {
      type: 'inbox.delivery.changed',
      sessionID: 's',
      inboxID: 'msg_1',
      delivery: 'steer'
    })
    expect(steered.inbox.s[0].delivery).toBe('steer')
  })

  it('does not duplicate a follow-up already shown as an optimistic turn', () => {
    const state: ReducerState = {
      ...empty,
      turns: {
        s: [
          {
            id: 'msg_1',
            role: 'user',
            createdAt: 1,
            parts: [{ type: 'text', id: 'msg_1:text', text: 'hi', streaming: false }]
          }
        ]
      }
    }
    const next = apply(state, {
      type: 'inbox.enqueued',
      sessionID: 's',
      inboxID: 'msg_1',
      delivery: 'queue',
      message: { text: 'hi' }
    })
    expect(next.inbox.s).toBeUndefined()
  })

  it('moves a delivered follow-up into the transcript, once', () => {
    const queued = apply(empty, {
      type: 'inbox.enqueued',
      sessionID: 's',
      inboxID: 'msg_1',
      delivery: 'steer',
      message: { text: 'hurry', files: ['a.txt'] }
    })
    const withTurns: ReducerState = { ...queued, turns: { s: [] } }
    const delivered = apply(withTurns, {
      type: 'inbox.delivered',
      sessionID: 's',
      inboxID: 'msg_1'
    })
    expect(delivered.inbox.s).toEqual([])
    expect(delivered.turns.s).toEqual([
      expect.objectContaining({ id: 'msg_1', role: 'user', files: ['a.txt'] })
    ])
    const again = apply(delivered, {
      type: 'inbox.delivered',
      sessionID: 's',
      inboxID: 'msg_1'
    })
    expect(again.turns.s).toHaveLength(1)
  })

  it('drops a cancelled follow-up without adding a turn', () => {
    const queued = apply(empty, {
      type: 'inbox.enqueued',
      sessionID: 's',
      inboxID: 'msg_1',
      delivery: 'queue',
      message: { text: 'never mind' }
    })
    const cancelled = apply(queued, {
      type: 'inbox.cancelled',
      sessionID: 's',
      inboxID: 'msg_1'
    })
    expect(cancelled.inbox.s).toEqual([])
    expect(cancelled.turns.s).toBeUndefined()
  })
})

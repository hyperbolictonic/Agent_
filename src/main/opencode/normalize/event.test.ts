import { describe, expect, it } from 'vitest'
import { normalizeEvent } from './event'

describe('normalizeEvent', () => {
  it('maps a text delta into an app event', () => {
    expect(
      normalizeEvent({
        type: 'session.text.delta',
        data: { sessionID: 's', assistantMessageID: 'm', ordinal: 3, delta: 'hi' }
      })
    ).toEqual({
      type: 'text.delta',
      sessionID: 's',
      messageID: 'm',
      ordinal: 3,
      delta: 'hi'
    })
  })

  it('maps tool success content into output text', () => {
    const event = normalizeEvent({
      type: 'session.tool.success',
      data: {
        sessionID: 's',
        assistantMessageID: 'm',
        id: 't',
        content: [{ type: 'text', text: 'ok\n' }]
      }
    })
    expect(event).toMatchObject({
      type: 'tool.update',
      sessionID: 's',
      messageID: 'm',
      part: { id: 't', status: 'completed', output: 'ok' }
    })
  })

  it('maps a permission request with its resources', () => {
    const event = normalizeEvent({
      type: 'permission.asked',
      data: {
        id: 'p',
        sessionID: 's',
        action: 'shell',
        resources: ['echo hi'],
        message: 'Run this?'
      }
    })
    expect(event).toMatchObject({
      type: 'approval.requested',
      approval: {
        id: 'p',
        sessionID: 's',
        action: 'shell',
        resources: ['echo hi'],
        message: 'Run this?'
      }
    })
  })

  it('maps execution success as the completion signal', () => {
    expect(
      normalizeEvent({ type: 'session.execution.succeeded', data: { sessionID: 's' } })
    ).toEqual({ type: 'run.status', sessionID: 's', status: 'succeeded' })
  })

  it('ignores unrelated events', () => {
    expect(normalizeEvent({ type: 'mcp.status.changed' })).toBeNull()
  })

  it('maps a queued user inbox item into a pending follow-up', () => {
    expect(
      normalizeEvent({
        type: 'session.inbox.enqueued',
        data: {
          sessionID: 's',
          inboxID: 'msg_1',
          item: {
            type: 'user',
            delivery: 'queue',
            payload: { text: 'follow up', files: [{ name: 'a.txt' }] }
          }
        }
      })
    ).toEqual({
      type: 'inbox.enqueued',
      sessionID: 's',
      inboxID: 'msg_1',
      delivery: 'queue',
      message: { text: 'follow up', files: ['a.txt'] }
    })
  })

  it('ignores non-user inbox work', () => {
    expect(
      normalizeEvent({
        type: 'session.inbox.enqueued',
        data: {
          sessionID: 's',
          inboxID: 'msg_c',
          item: { type: 'compaction', delivery: 'queue', payload: {} }
        }
      })
    ).toBeNull()
  })

  it('maps inbox delivery changes and removals', () => {
    expect(
      normalizeEvent({
        type: 'session.inbox.delivery.changed',
        data: { sessionID: 's', inboxID: 'msg_1', delivery: 'steer' }
      })
    ).toEqual({
      type: 'inbox.delivery.changed',
      sessionID: 's',
      inboxID: 'msg_1',
      delivery: 'steer'
    })
    expect(
      normalizeEvent({
        type: 'session.inbox.delivered',
        data: { sessionID: 's', inboxID: 'msg_1' }
      })
    ).toEqual({ type: 'inbox.delivered', sessionID: 's', inboxID: 'msg_1' })
    expect(
      normalizeEvent({
        type: 'session.inbox.cancelled',
        data: { sessionID: 's', inboxID: 'msg_2' }
      })
    ).toEqual({ type: 'inbox.cancelled', sessionID: 's', inboxID: 'msg_2' })
  })
})

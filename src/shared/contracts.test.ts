import { describe, expect, it } from 'vitest'
import { inboxDeliverySchema, promptSchema } from './contracts'

describe('promptSchema', () => {
  const file = {
    uri: 'data:text/plain;base64,aGVsbG8=',
    name: 'notes.txt',
    source: { type: 'inline' as const }
  }

  it('accepts a text prompt with a retry-safe id', () => {
    expect(promptSchema.parse({ sessionID: 'ses_1', id: 'msg_1', text: '  hello  ' })).toEqual({
      sessionID: 'ses_1',
      id: 'msg_1',
      text: 'hello'
    })
  })

  it('accepts a files-only prompt', () => {
    expect(
      promptSchema.parse({ sessionID: 'ses_1', text: '   ', delivery: 'queue', files: [file] })
    ).toEqual({ sessionID: 'ses_1', text: '', delivery: 'queue', files: [file] })
  })

  it('rejects an empty prompt with no files', () => {
    expect(() => promptSchema.parse({ sessionID: 'ses_1', text: '   ' })).toThrow()
  })

  it('rejects a message id the server would not recognise', () => {
    expect(() => promptSchema.parse({ sessionID: 'ses_1', id: 'local-1', text: 'hi' })).toThrow()
  })

  it('rejects too many files', () => {
    expect(() =>
      promptSchema.parse({
        sessionID: 'ses_1',
        text: '',
        files: Array.from({ length: 21 }, () => file)
      })
    ).toThrow()
  })
})

describe('inboxDeliverySchema', () => {
  it('accepts steering one inbox item', () => {
    expect(
      inboxDeliverySchema.parse({ sessionID: 'ses_1', inboxID: 'msg_1', delivery: 'steer' })
    ).toEqual({ sessionID: 'ses_1', inboxID: 'msg_1', delivery: 'steer' })
  })

  it('rejects an unknown delivery mode', () => {
    expect(() =>
      inboxDeliverySchema.parse({ sessionID: 'ses_1', inboxID: 'msg_1', delivery: 'later' })
    ).toThrow()
  })
})

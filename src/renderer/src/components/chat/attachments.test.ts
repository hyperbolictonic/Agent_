import { describe, expect, it } from 'vitest'
import {
  MAX_ATTACHMENT_BYTES,
  attachmentFits,
  encodeBase64,
  readFileAttachment,
  toPromptFiles
} from './attachments'

describe('encodeBase64', () => {
  it('encodes an empty buffer and a known phrase', () => {
    expect(encodeBase64(new Uint8Array())).toBe('')
    expect(encodeBase64(new TextEncoder().encode('hello attachment'))).toBe('aGVsbG8gYXR0YWNobWVudA==')
  })

  it('encodes more than one chunk', () => {
    const bytes = new Uint8Array(0x8000 + 3).fill(1)
    expect(encodeBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'))
  })
})

describe('attachmentFits', () => {
  it('accepts files at the limit and rejects larger ones', () => {
    expect(attachmentFits({ size: MAX_ATTACHMENT_BYTES })).toBe(true)
    expect(attachmentFits({ size: MAX_ATTACHMENT_BYTES + 1 })).toBe(false)
  })
})

describe('readFileAttachment', () => {
  it('reads a file into an inline data URL with its name and mime', async () => {
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    const attachment = await readFileAttachment(file)

    expect(attachment).toMatchObject({
      name: 'notes.txt',
      mime: 'text/plain',
      size: 5,
      uri: 'data:text/plain;base64,aGVsbG8='
    })
    expect(toPromptFiles([attachment])).toEqual([
      {
        uri: 'data:text/plain;base64,aGVsbG8=',
        name: 'notes.txt',
        source: { type: 'inline' }
      }
    ])
  })

  it('names an unnamed file with the shared fallback', async () => {
    const file = new File(['x'], '   ', { type: '' })
    const attachment = await readFileAttachment(file)

    expect(attachment.name).toBe('Attachment')
    expect(attachment.mime).toBe('application/octet-stream')
    expect(attachment.uri).toBe('data:application/octet-stream;base64,eA==')
  })
})

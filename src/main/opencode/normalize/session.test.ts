import { describe, expect, it } from 'vitest'
import type { RawAssistantMessage } from './types'
import { toChatTurns, toModelOption } from './session'

function assistant(extra: Partial<RawAssistantMessage> = {}): RawAssistantMessage {
  return { id: 'm', type: 'assistant', time: { created: 1 }, content: [], ...extra }
}

describe('toModelOption', () => {
  it('picks the standard price tier', () => {
    const option = toModelOption({
      providerID: 'provider',
      id: 'model',
      name: 'Model',
      cost: [
        {
          tier: { type: 'context', size: 200_000 },
          input: 15,
          output: 60,
          cache: { read: 1.5, write: 3 }
        },
        { input: 3, output: 15, cache: { read: 0.3, write: 0.75 } }
      ]
    })

    expect(option.pricing).toEqual({ input: 3, output: 15, cacheRead: 0.3, cacheWrite: 0.75 })
  })

  it('falls back to the first tier when none is standard', () => {
    const option = toModelOption({
      providerID: 'provider',
      id: 'model',
      name: 'Model',
      cost: [
        {
          tier: { type: 'context', size: 200_000 },
          input: 15,
          output: 60,
          cache: { read: 1.5, write: 3 }
        }
      ]
    })

    expect(option.pricing).toEqual({ input: 15, output: 60, cacheRead: 1.5, cacheWrite: 3 })
  })

  it('omits pricing when the model lists no cost', () => {
    const option = toModelOption({ providerID: 'provider', id: 'model', name: 'Model', cost: [] })

    expect(option).not.toHaveProperty('pricing')
  })
})

describe('toChatTurns attachments', () => {
  it('keeps the names of files a user attached to their message', () => {
    const [turn] = toChatTurns([
      {
        id: 'msg_1',
        type: 'user',
        time: { created: 1 },
        text: '',
        files: [{ name: 'notes.md' }, {}]
      }
    ])

    expect(turn.files).toEqual(['notes.md', 'Attachment'])
  })
})

describe('toChatTurns usage', () => {
  it('maps reported cost and tokens into turn usage', () => {
    const [turn] = toChatTurns([
      assistant({
        cost: 0.0125,
        tokens: { input: 900, output: 120, reasoning: 30, cache: { read: 400, write: 80 } }
      })
    ])

    expect(turn.usage).toEqual({
      cost: 0.0125,
      input: 900,
      output: 120,
      reasoning: 30,
      cacheRead: 400,
      cacheWrite: 80
    })
  })

  it('omits usage when the message reports neither cost nor tokens', () => {
    const [turn] = toChatTurns([assistant()])

    expect(turn).not.toHaveProperty('usage')
  })
})

/** One completed tool call whose content includes an image file part. */
function toolMessage(uri: string): RawAssistantMessage {
  return assistant({
    content: [
      {
        type: 'tool',
        id: 'tool-1',
        name: 'generate_image',
        state: {
          status: 'completed',
          input: {},
          content: [
            { type: 'text', text: 'Saved inline.png' },
            { type: 'file', uri, mime: 'image/png', name: 'inline.png' }
          ]
        }
      }
    ]
  })
}

describe('toChatTurns tool images', () => {
  it('keeps an image the tool returned, relative to the session workspace', () => {
    const root = process.platform === 'win32' ? 'C:\\work\\chat' : '/work/chat'
    const uri = process.platform === 'win32' ? 'C:\\work\\chat\\out\\inline.png' : '/work/chat/out/inline.png'
    const [turn] = toChatTurns([toolMessage(uri)], root)

    const part = turn.parts[0]
    expect(part.type).toBe('tool')
    expect(part.type === 'tool' ? part.images : undefined).toEqual([
      { src: 'out/inline.png', name: 'inline.png', path: uri }
    ])
    expect(part.type === 'tool' ? part.output : undefined).toBe('Saved inline.png')
  })

  it('keeps a data URI without needing a workspace', () => {
    const [turn] = toChatTurns([toolMessage('data:image/png;base64,AAAA')])

    const part = turn.parts[0]
    expect(part.type === 'tool' ? part.images : undefined).toEqual([
      { src: 'data:image/png;base64,AAAA', name: 'inline.png' }
    ])
  })

  it('drops an image from outside the workspace', () => {
    const root = process.platform === 'win32' ? 'C:\\work\\chat' : '/work/chat'
    const uri = process.platform === 'win32' ? 'C:\\temp\\inline.png' : '/tmp/inline.png'
    const [turn] = toChatTurns([toolMessage(uri)], root)

    const part = turn.parts[0]
    expect(part.type === 'tool' ? part.images : undefined).toBeUndefined()
  })
})

import { describe, expect, it } from 'vitest'
import { toolImageSrc } from './tool-image-src'

const png = 'data:image/png;base64,iVBORw0KGgo='

describe('toolImageSrc', () => {
  it('passes a data URI through untouched, with or without a workspace', () => {
    expect(toolImageSrc(png, { chatID: 'chat_1' })).toBe(png)
    expect(toolImageSrc(png, null)).toBe(png)
  })

  it('serves a relative path from the chat workspace', () => {
    expect(toolImageSrc('shots/hero.png', { chatID: 'chat_1' })).toBe(
      'agent-file://chat/chat_1/shots/hero.png'
    )
  })

  it('serves a relative path from the agent workspace', () => {
    expect(toolImageSrc('out.png', { botID: 'bot_assistant' })).toBe(
      'agent-file://bot/bot_assistant/out.png'
    )
  })

  it('returns null for a relative path when the workspace is unknown', () => {
    expect(toolImageSrc('shots/hero.png', null)).toBeNull()
  })

  it('encodes spaces and non-ASCII in the path and keeps the separators', () => {
    const url = toolImageSrc('shots/Ünïcode image.png', { chatID: 'chat_1' }) ?? ''
    expect(url).toContain('agent-file://chat/chat_1/shots/')
    expect(url).toContain(encodeURIComponent('Ünïcode image.png'))
    expect(url).toContain('%20')
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveReplyImage } from './reply-image'

/** Making the resolver think it runs on Windows, so the copy path uses `\`. */
function onWindows(): void {
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resolveReplyImage', () => {
  it('serves a relative path from the chat workspace, with the path to copy', () => {
    onWindows()

    expect(resolveReplyImage('out/cat.png', { chatID: 'chat_1', root: 'C:\\work' })).toEqual({
      src: 'agent-file://chat/chat_1/out/cat.png',
      path: 'C:\\work\\out\\cat.png'
    })
  })

  it('serves a relative path from the agent workspace', () => {
    expect(
      resolveReplyImage('out.png', { botID: 'bot_assistant', root: '/home/mike/work' })
    ).toEqual({
      src: 'agent-file://bot/bot_assistant/out.png',
      path: '/home/mike/work/out.png'
    })
  })

  it('drops a leading `./` before joining the workspace folder', () => {
    onWindows()

    expect(resolveReplyImage('./out/cat.png', { chatID: 'chat_1', root: 'C:\\work' })?.path).toBe(
      'C:\\work\\out\\cat.png'
    )
  })

  it('has no copy path when the workspace folder is unknown', () => {
    expect(resolveReplyImage('out/cat.png', { chatID: 'chat_1' })).toEqual({
      src: 'agent-file://chat/chat_1/out/cat.png'
    })
  })

  it('skips the copy path for a source that climbs out of the workspace', () => {
    const image = resolveReplyImage('../../secret.png', { chatID: 'chat_1', root: 'C:\\work' })

    expect(image?.src).toBe('agent-file://chat/chat_1/../../secret.png')
    expect(image?.path).toBeUndefined()
  })

  it('renders nothing for a relative path when the workspace is unknown', () => {
    expect(resolveReplyImage('out/cat.png', null)).toBeNull()
  })

  it('passes an inline image through untouched, with no path to copy', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo='

    expect(resolveReplyImage(png, { chatID: 'chat_1', root: 'C:\\work' })).toEqual({ src: png })
    expect(resolveReplyImage(png, null)).toEqual({ src: png })
  })

  it('passes a served workspace URL through untouched', () => {
    const url = 'agent-file://chat/chat_1/out/cat.png'

    expect(resolveReplyImage(url, { chatID: 'chat_1', root: 'C:\\work' })).toEqual({ src: url })
  })

  it('renders nothing for a URL that must not be shown', () => {
    expect(resolveReplyImage('javascript:alert(1)', { chatID: 'chat_1' })).toBeNull()
    expect(resolveReplyImage('file:///C:/secret.png', { chatID: 'chat_1' })).toBeNull()
    expect(resolveReplyImage('', { chatID: 'chat_1' })).toBeNull()
  })
})

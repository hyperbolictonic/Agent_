import { describe, expect, it } from 'vitest'
import {
  checkChannels,
  extractHandlers,
  extractPreload,
  extractSends,
  readCall
} from './check-ipc.mjs'

const MAIN = `
import { ipcMain } from 'electron'
ipcMain.handle('session:list', async (_event, input: unknown) => {
  const { botID } = botIDSchema.parse(input)
  return botID
})
ipcMain.handle('app:bootstrap', () => bootstrap(services))
ipcMain.on('fire:and:forget', () => {})
`

const PRELOAD = `
ipcRenderer.invoke('session:list', { botID })
ipcRenderer.invoke('app:bootstrap')
ipcRenderer.send('fire:and:forget')
ipcRenderer.on('app:event', listener)
`

describe('extractHandlers', () => {
  it('reads channels, methods, and the input parameter', () => {
    const handlers = extractHandlers(MAIN, 'main.ts')
    expect(handlers.map((handler) => handler.channel)).toEqual([
      'session:list',
      'app:bootstrap',
      'fire:and:forget'
    ])
    expect(handlers[0].method).toBe('handle')
    expect(handlers[0].param).toBe('input')
    expect(handlers[0].body).toContain('botIDSchema.parse(input)')
    expect(handlers[1].param).toBeNull()
    expect(handlers[2].method).toBe('on')
  })

  it('ignores braces inside strings when reading a handler body', () => {
    const source = `
      ipcMain.handle('echo', async (_event, input) => {
        const label = 'not a } brace'
        return label + input.value
      })
    `
    const [handler] = extractHandlers(source, 'main.ts')
    expect(handler.body).toContain("'not a } brace'")
    expect(handler.body).toContain('input.value')
  })
})

describe('extractPreload', () => {
  it('separates invokes, sends, and listeners', () => {
    const { invoke, send, listen } = extractPreload(PRELOAD, 'preload.ts')
    expect(invoke.map((item) => item.channel)).toEqual(['session:list', 'app:bootstrap'])
    expect(send.map((item) => item.channel)).toEqual(['fire:and:forget'])
    expect(listen.map((item) => item.channel)).toEqual(['app:event'])
  })
})

describe('extractSends', () => {
  it('reads webContents pushes', () => {
    const sends = extractSends(`mainWindow.webContents.send('app:event', event)`, 'index.ts')
    expect(sends.map((item) => item.channel)).toEqual(['app:event'])
  })
})

describe('readCall', () => {
  it('takes the expression body of a concise handler', () => {
    const source = `ipcMain.handle('x', () => bootstrap(services))\n`
    const call = readCall(source, source.indexOf('() =>'))
    expect(call.body).toBe('bootstrap(services))')
  })
})

describe('checkChannels', () => {
  const base = () => {
    const handlers = extractHandlers(MAIN, 'main.ts')
    const { invoke, send, listen } = extractPreload(PRELOAD, 'preload.ts')
    return {
      handlers,
      invokes: invoke,
      preloadSends: send,
      preloadListeners: listen,
      mainSends: extractSends(`window.webContents.send('app:event')`, 'index.ts')
    }
  }

  it('passes a wired seam', () => {
    expect(checkChannels(base())).toEqual([])
  })

  it('flags an invoke with no handler', () => {
    const input = base()
    input.invokes.push({ channel: 'missing:handler', file: 'preload.ts', line: 9 })
    expect(checkChannels(input)).toContain(
      'preload invokes "missing:handler" but main never handles it (preload.ts:9)'
    )
  })

  it('flags a handler nobody invokes', () => {
    const input = base()
    input.handlers.push({
      channel: 'dead:handler',
      method: 'handle',
      param: null,
      body: '',
      file: 'main.ts',
      line: 20
    })
    expect(checkChannels(input)).toContain(
      'handler "dead:handler" is never invoked from preload (main.ts:20)'
    )
  })

  it('flags a duplicate registration', () => {
    const input = base()
    input.handlers.push({ ...input.handlers[0], line: 30 })
    expect(checkChannels(input)[0]).toBe(
      'duplicate handler "session:list" (main.ts:3 and main.ts:30)'
    )
  })

  it('flags input that is read without a zod parse', () => {
    const input = base()
    input.handlers[0] = { ...input.handlers[0], body: 'return input.botID' }
    expect(checkChannels(input)).toContain(
      'handler "session:list" reads "input" without zod .parse() (main.ts:3)'
    )
  })

  it('flags a preload send with no main listener', () => {
    const input = base()
    input.preloadSends.push({ channel: 'ghost:send', file: 'preload.ts', line: 9 })
    expect(checkChannels(input)).toContain(
      'preload sends "ghost:send" but main never listens for it (preload.ts:9)'
    )
  })

  it('flags a listener with no sender', () => {
    const input = base()
    input.mainSends = []
    expect(checkChannels(input)).toContain(
      'preload listens on "app:event" but main never sends it (preload.ts:5)'
    )
  })
})

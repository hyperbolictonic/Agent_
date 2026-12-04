import { describe, expect, beforeEach, it, vi } from 'vitest'
import type { WebContents } from 'electron'
import { createTerminal, type TerminalServices } from './runtime'
import type { TerminalIO } from './io'
import type { TerminalTabs } from './tabs'

interface FakePty {
  cols: number
  rows: number
  pid: number
  process: string
  onData: (listener: (data: string) => void) => { dispose: () => void }
  onExit: (listener: (event: { exitCode: number }) => void) => { dispose: () => void }
  write: ReturnType<typeof vi.fn>
  resize: ReturnType<typeof vi.fn>
  kill: ReturnType<typeof vi.fn>
  emit: (data: string) => void
  end: (exitCode: number) => void
}

const state = vi.hoisted(() => ({ ptys: [] as FakePty[] }))

vi.mock('@lydell/node-pty', () => ({
  spawn: (
    _file: string,
    _args: string[],
    options: { cols: number; rows: number; name: string }
  ) => {
    let onData: ((data: string) => void) | null = null
    let onExit: ((event: { exitCode: number }) => void) | null = null
    const pty: FakePty = {
      cols: options.cols,
      rows: options.rows,
      pid: 1,
      process: options.name,
      onData: (listener) => {
        onData = listener
        return { dispose: () => undefined }
      },
      onExit: (listener) => {
        onExit = listener
        return { dispose: () => undefined }
      },
      write: vi.fn(),
      resize: vi.fn((cols: number, rows: number) => {
        pty.cols = cols
        pty.rows = rows
      }),
      kill: vi.fn(),
      emit: (data) => onData?.(data),
      end: (exitCode) => onExit?.({ exitCode })
    }
    state.ptys.push(pty)
    return pty
  }
}))

function services(): TerminalServices {
  return {
    registry: { list: async () => [{ id: 'bot-1', workspace: process.cwd() }] },
    chats: { list: async () => [{ id: 'chat-1', workspace: process.cwd() }] }
  } as unknown as TerminalServices
}

function sender(): WebContents & { send: ReturnType<typeof vi.fn> } {
  return {
    id: 1,
    isDestroyed: () => false,
    send: vi.fn()
  } as unknown as WebContents & { send: ReturnType<typeof vi.fn> }
}

const target = { botID: 'bot-1' }
const size = { cols: 80, rows: 24 }

describe('terminal tabs', () => {
  let tabs: TerminalTabs
  let io: TerminalIO
  let screen: ReturnType<typeof sender>

  beforeEach(() => {
    state.ptys = []
    const terminal = createTerminal(services())
    tabs = terminal.tabs
    io = terminal.io
    screen = sender()
  })

  it('creates one tab per workspace and reuses it', async () => {
    const first = await tabs.ensure(target, size.cols, size.rows, screen, 'a1')
    const again = await tabs.ensure(target, size.cols, size.rows, screen, 'a2')
    expect(again.id).toBe(first.id)
    expect(tabs.list(target)).toHaveLength(1)
    expect(state.ptys).toHaveLength(1)
    expect(first.title.length).toBeGreaterThan(0)
  })

  it('creates only one tab when two panes ensure at the same time', async () => {
    const [a, b] = await Promise.all([
      tabs.ensure(target, size.cols, size.rows, screen, 'a1'),
      tabs.ensure(target, size.cols, size.rows, screen, 'a2')
    ])
    expect(a.id).toBe(b.id)
    expect(state.ptys).toHaveLength(1)
    expect(tabs.list(target)).toHaveLength(1)
  })

  it('numbers each extra tab after the shell name', async () => {
    const first = await tabs.create(target, size.cols, size.rows, screen, 'a1')
    const second = await tabs.create(target, size.cols, size.rows, screen, 'a2')
    expect(second.title).toBe(`${first.title} 2`)
    expect(tabs.list(target).map((tab) => tab.title)).toEqual([first.title, second.title])
  })

  it('keeps workspaces apart', async () => {
    const bot = await tabs.create(target, size.cols, size.rows, screen, 'a1')
    const chat = await tabs.create({ chatID: 'chat-1' }, size.cols, size.rows, screen, 'a2')
    expect(tabs.list(target).map((tab) => tab.id)).toEqual([bot.id])
    expect(tabs.list({ chatID: 'chat-1' }).map((tab) => tab.id)).toEqual([chat.id])
  })

  it('renames and closes a tab', async () => {
    const first = await tabs.create(target, size.cols, size.rows, screen, 'a1')
    const second = await tabs.create(target, size.cols, size.rows, screen, 'a2')
    tabs.rename(first.id, 'Build')
    expect(tabs.list(target)[0].title).toBe('Build')

    tabs.close(first.id)
    expect(tabs.list(target).map((tab) => tab.id)).toEqual([second.id])
    expect(state.ptys[0].kill).toHaveBeenCalled()
  })

  it('replays buffered output and resizes on attach', async () => {
    const opened = await tabs.ensure(target, size.cols, size.rows, screen, 'a1')
    state.ptys[0].emit('hello')
    const again = tabs.attach(opened.id, 100, 30, screen, 'a2')
    expect(again.buffer).toBe('hello')
    expect(again.seq).toBe(1)
    expect(state.ptys[0].resize).toHaveBeenCalledWith(100, 30)
  })

  it('ignores a detach from a newer screen', async () => {
    const opened = await tabs.ensure(target, size.cols, size.rows, screen, 'a1')
    tabs.attach(opened.id, size.cols, size.rows, screen, 'a2')

    io.detach(opened.id, screen, 'a1')
    state.ptys[0].emit('still-here')
    expect(screen.send).toHaveBeenCalledWith(
      'terminal:data',
      expect.objectContaining({ data: 'still-here' })
    )

    screen.send.mockClear()
    io.detach(opened.id, screen, 'a2')
    state.ptys[0].emit('gone')
    expect(screen.send).not.toHaveBeenCalled()
  })

  it('restarts in place and keeps the title', async () => {
    const first = await tabs.create(target, size.cols, size.rows, screen, 'a1')
    const second = await tabs.create(target, size.cols, size.rows, screen, 'a2')
    tabs.rename(second.id, 'Build')

    const restarted = tabs.restart(second.id, screen, 'a9')
    expect(restarted?.title).toBe('Build')
    expect(tabs.list(target).map((tab) => tab.id)).toEqual([first.id, second.id])
    expect(state.ptys).toHaveLength(3)
  })

  it('marks a tab exited when its shell ends', async () => {
    const opened = await tabs.ensure(target, size.cols, size.rows, screen, 'a1')
    state.ptys[0].end(3)
    expect(tabs.list(target)[0].exited).toBe(true)
    expect(tabs.list(target)[0].exitCode).toBe(3)
    expect(tabs.attach(opened.id, size.cols, size.rows, screen, 'a2').buffer).toContain(
      'process exited with code 3'
    )
  })
})

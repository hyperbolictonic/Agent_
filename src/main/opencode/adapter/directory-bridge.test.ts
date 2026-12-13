import type { ClientMcpTool } from '@opencode/client/mcp'
import { join, resolve, sep } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { CreateSessionRequest, OpenCodePort } from '../port'
import { DirectoryBridge, withMcpBridges } from './directory-bridge'

/** A fixed timestamp: 2026-12-06T09:00:00Z. */
const NOW = Date.UTC(2026, 11, 6, 9)

/** The fake workspace root, resolved so the test is separator-agnostic. */
const ROOT = resolve('ws')

/** The one tool a test bridge registers; only its presence is asserted. */
const ping: ClientMcpTool = { name: 'ping', handler: () => ({ content: [] }) }

/** A bridge named like a real one, holding a placeholder tool. */
class NamedBridge extends DirectoryBridge {
  constructor(name: string, port: OpenCodePort, now?: () => number) {
    super(name, port, () => [ping], now)
  }
}

/** A port that records registration per directory and the calls the wrapper delegates. */
function fakePort(options: { sessionDirectory?: (id: string) => Promise<string | null> } = {}): {
  port: OpenCodePort
  events: string[]
  handles: { close: ReturnType<typeof vi.fn> }[]
  clientMcp: ReturnType<typeof vi.fn>
  sessionDirectory: ReturnType<typeof vi.fn>
} {
  const events: string[] = []
  const handles: { close: ReturnType<typeof vi.fn> }[] = []
  const clientMcp = vi.fn(async (name: string, _tools: ClientMcpTool[], directory: string) => {
    events.push(`register:${name}:${directory}`)
    const handle = {
      close: vi.fn(async () => {
        events.push(`close:${name}:${directory}`)
      })
    }
    handles.push(handle)
    return handle
  })
  const sessionDirectory = vi.fn(options.sessionDirectory ?? (async (id: string) => join(ROOT, id)))
  const port = {
    clientMcp,
    sessionDirectory,
    createSession: async (input: CreateSessionRequest) => {
      events.push('createSession')
      return { id: 'ses_1', botID: input.botID, title: 'new', createdAt: NOW, updatedAt: NOW }
    },
    prompt: async () => {
      events.push('prompt')
    },
    moveSession: async () => {
      events.push('moveSession')
    },
    forkSession: async () => {
      events.push('forkSession')
      return { id: 'ses_child', title: 'child' }
    },
    compactSession: async () => {
      events.push('compactSession')
      return { id: 'msg_1' }
    },
    waitSession: async () => {
      events.push('waitSession')
    },
    compactionPending: async () => false
  } as unknown as OpenCodePort
  return { port, events, handles, clientMcp, sessionDirectory }
}

describe('DirectoryBridge', () => {
  it('registers each bridge name once per directory', async () => {
    const { port, clientMcp } = fakePort()
    const toolbox = new NamedBridge('toolbox', port)
    const schedules = new NamedBridge('schedules', port)

    await toolbox.ensure(ROOT)
    await schedules.ensure(ROOT)
    await toolbox.ensure(join(ROOT, 'other'))

    expect(clientMcp.mock.calls.map(([name, , directory]) => `${name}:${directory}`)).toEqual([
      `toolbox:${ROOT}`,
      `schedules:${ROOT}`,
      `toolbox:${join(ROOT, 'other')}`
    ])
  })

  it('shares one registration across concurrent ensures and spellings', async () => {
    const { port, clientMcp } = fakePort()
    const bridge = new NamedBridge('toolbox', port)
    const spellings = [ROOT, `${ROOT}${sep}`]
    if (process.platform === 'win32') spellings.push(ROOT.toUpperCase())

    await Promise.all(spellings.map((directory) => bridge.ensure(directory)))

    expect(clientMcp).toHaveBeenCalledTimes(1)
  })

  it('closes every handle of both bridges', async () => {
    const { port, handles } = fakePort()
    const toolbox = new NamedBridge('toolbox', port)
    const schedules = new NamedBridge('schedules', port)
    await toolbox.ensure(ROOT)
    await toolbox.ensure(join(ROOT, 'other'))
    await schedules.ensure(ROOT)
    await schedules.ensure(join(ROOT, 'other'))

    await Promise.all([toolbox.close(), schedules.close()])

    expect(handles).toHaveLength(4)
    for (const handle of handles) expect(handle.close).toHaveBeenCalledTimes(1)
  })
})

describe('withMcpBridges', () => {
  /** The two registrations a create, prompt or move of one directory makes. */
  function registrations(directory: string): string[] {
    return [`register:toolbox:${directory}`, `register:schedules:${directory}`]
  }

  /** A wrapped port over both bridge names. */
  function wrappedPort(port: OpenCodePort): OpenCodePort {
    return withMcpBridges(port, [
      new NamedBridge('toolbox', port),
      new NamedBridge('schedules', port)
    ])
  }

  it('registers every bridge for the created directory and caches it', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = wrappedPort(port)

    await wrapped.createSession({ botID: 'bot-1', directory: ROOT })
    await wrapped.prompt('ses_1', 'hello')

    expect(events).toEqual([...registrations(ROOT), 'createSession', 'prompt'])
    expect(sessionDirectory).not.toHaveBeenCalled()
  })

  it('resolves and registers every bridge for an uncached session', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = wrappedPort(port)
    const directory = join(ROOT, 'ses_9')

    await wrapped.prompt('ses_9', 'hello')

    expect(sessionDirectory).toHaveBeenCalledWith('ses_9')
    expect(events).toEqual([...registrations(directory), 'prompt'])

    await wrapped.prompt('ses_9', 'again')
    expect(sessionDirectory).toHaveBeenCalledTimes(1)
  })

  it('registers every bridge for the moved directory', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = wrappedPort(port)
    const moved = join(ROOT, 'moved')

    await wrapped.moveSession('ses_1', moved)
    await wrapped.prompt('ses_1', 'hello')

    expect(events).toEqual(['moveSession', ...registrations(moved), 'prompt'])
    expect(sessionDirectory).not.toHaveBeenCalled()
  })

  it('gives a forked session its parent directory without registering again', async () => {
    const { port, events, sessionDirectory, clientMcp } = fakePort()
    const wrapped = wrappedPort(port)

    await wrapped.createSession({ botID: 'bot-1', directory: ROOT })
    await wrapped.forkSession('ses_1')
    await wrapped.prompt('ses_child', 'hello')

    expect(events).toEqual([...registrations(ROOT), 'createSession', 'forkSession', 'prompt'])
    expect(clientMcp).toHaveBeenCalledTimes(2)
    expect(sessionDirectory).not.toHaveBeenCalled()
  })

  it('resolves and registers every bridge when forking an uncached session', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = wrappedPort(port)
    const directory = join(ROOT, 'ses_9')

    await wrapped.forkSession('ses_9')

    expect(sessionDirectory).toHaveBeenCalledWith('ses_9')
    expect(events).toEqual(['forkSession', ...registrations(directory)])
  })

  it('resolves and registers every bridge when compacting an uncached session', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = wrappedPort(port)
    const directory = join(ROOT, 'ses_9')

    await wrapped.compactSession('ses_9')

    expect(sessionDirectory).toHaveBeenCalledWith('ses_9')
    expect(events).toEqual([...registrations(directory), 'compactSession'])
  })

  it('compacts a fresh fork through the directory its parent cached', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = wrappedPort(port)

    await wrapped.createSession({ botID: 'bot-1', directory: ROOT })
    await wrapped.forkSession('ses_1')
    await wrapped.compactSession('ses_child')

    expect(events).toEqual([
      ...registrations(ROOT),
      'createSession',
      'forkSession',
      'compactSession'
    ])
    expect(sessionDirectory).not.toHaveBeenCalled()
  })

  it('resolves and registers every bridge when waiting on an uncached session', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = wrappedPort(port)
    const directory = join(ROOT, 'ses_9')

    await wrapped.waitSession('ses_9')

    expect(sessionDirectory).toHaveBeenCalledWith('ses_9')
    expect(events).toEqual([...registrations(directory), 'waitSession'])
  })

  it('warns once and still prompts when no directory can be resolved', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { port, events } = fakePort({
      sessionDirectory: async () => {
        throw new Error('service offline')
      }
    })
    const wrapped = wrappedPort(port)

    await wrapped.prompt('ses_1', 'hello')
    await wrapped.prompt('ses_1', 'again')

    expect(events).toEqual(['prompt', 'prompt'])
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { readySocket, readyWhenListed } from './ready-socket'

/** A socket base that records construction and forwards event listeners. */
class FakeSocket extends EventTarget {
  constructor(
    readonly url: string | URL,
    readonly init?: unknown
  ) {
    super()
  }
}

/** One text frame as the MCP server sends it. */
function frame(value: unknown): MessageEvent {
  return new MessageEvent('message', {
    data: typeof value === 'string' ? value : JSON.stringify(value)
  })
}

/** The fake base as the wrapper's parameter type. */
function fakeBase(): typeof WebSocket {
  return FakeSocket as unknown as typeof WebSocket
}

afterEach(() => {
  vi.useRealTimers()
})

describe('readySocket', () => {
  it('reports the first tools/list request exactly once', () => {
    const onReady = vi.fn()
    const Socket = readySocket(fakeBase(), onReady)
    const socket = new Socket('ws://127.0.0.1:1/')

    expect(onReady).not.toHaveBeenCalled()
    socket.dispatchEvent(frame({ method: 'initialize' }))
    expect(onReady).not.toHaveBeenCalled()

    socket.dispatchEvent(frame({ method: 'tools/list', id: 2 }))
    expect(onReady).toHaveBeenCalledTimes(1)

    socket.dispatchEvent(frame({ method: 'tools/list', id: 3 }))
    expect(onReady).toHaveBeenCalledTimes(1)
  })

  it('ignores binary frames and unrelated requests', () => {
    const onReady = vi.fn()
    const Socket = readySocket(fakeBase(), onReady)
    const socket = new Socket('ws://127.0.0.1:1/')

    socket.dispatchEvent(frame({ method: 'tools/call', params: { name: 'search' } }))
    socket.dispatchEvent(new MessageEvent('message', { data: new ArrayBuffer(2) }))

    expect(onReady).not.toHaveBeenCalled()
  })

  it('forwards the handshake options the client passes as a second argument', () => {
    const Socket = readySocket(fakeBase(), () => {})
    const init = { headers: { authorization: 'Basic x' } }

    const socket = new Socket('ws://127.0.0.1:1/', init as unknown as string[])

    expect((socket as unknown as FakeSocket).init).toBe(init)
  })
})

describe('readyWhenListed', () => {
  it('settles on the first tools/list frame without warning', async () => {
    vi.useFakeTimers()
    const onTimeout = vi.fn()
    const { socket, ready } = readyWhenListed(fakeBase(), 2_000, onTimeout)
    const instance = new socket('ws://127.0.0.1:1/')

    instance.dispatchEvent(frame({ method: 'tools/list' }))
    await ready
    vi.advanceTimersByTime(2_000)

    expect(onTimeout).not.toHaveBeenCalled()
  })

  it('warns and settles anyway when the list never arrives', async () => {
    vi.useFakeTimers()
    const onTimeout = vi.fn()
    const { ready } = readyWhenListed(fakeBase(), 2_000, onTimeout)

    vi.advanceTimersByTime(2_000)
    await ready

    expect(onTimeout).toHaveBeenCalledTimes(1)
  })

  it('cancels without settling as a timeout', async () => {
    vi.useFakeTimers()
    const onTimeout = vi.fn()
    const { ready, cancel } = readyWhenListed(fakeBase(), 2_000, onTimeout)

    cancel()
    await ready
    vi.advanceTimersByTime(2_000)

    expect(onTimeout).not.toHaveBeenCalled()
  })
})

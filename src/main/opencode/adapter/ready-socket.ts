/** A WebSocket constructor, typed without naming the DOM or undici declarations. */
type SocketConstructor = new (url: string | URL, protocols?: string | string[]) => WebSocket

/** A socket constructor plus the signal that the server has asked for the tools. */
export interface ReadySocket {
  /** The constructor to hand to `connectClientMcp`. */
  socket: typeof WebSocket
  /** Resolves on the first `tools/list` frame, or when `timeoutMs` expires. */
  ready: Promise<void>
  /** Stop waiting and clear the timer, for a connection that already failed. */
  cancel(): void
}

/** The method name the client sends once the MCP handshake has succeeded. */
const LIST_METHOD = '"tools/list"'

/**
 * Wrap a WebSocket constructor so its instances report the first `tools/list`
 * frame, which the client asks for only after `initialize` has completed.
 */
export function readySocket(base: SocketConstructor, onReady: () => void): typeof WebSocket {
  class ReadySocket extends base {
    private reported = false

    constructor(url: string | URL, protocols?: string | string[]) {
      // The client passes its handshake options here rather than a protocol
      // list; Node's WebSocket accepts that object in the same position.
      super(url, protocols)
      this.addEventListener('message', (event) => {
        if (this.reported) return
        if (typeof event.data === 'string' && event.data.includes(LIST_METHOD)) {
          this.reported = true
          onReady()
        }
      })
    }
  }
  // The subclass has the base's runtime shape but not its static members.
  return ReadySocket as unknown as typeof WebSocket
}

/**
 * Build a socket whose first `tools/list` frame settles `ready`; a server that
 * never lists the tools settles it after `timeoutMs` and calls `onTimeout`, so
 * a disconnected server cannot block a session.
 */
export function readyWhenListed(
  base: SocketConstructor,
  timeoutMs: number,
  onTimeout: () => void
): ReadySocket {
  let markReady = (): void => {}
  const ready = new Promise<void>((resolve) => {
    markReady = resolve
  })
  const timer = setTimeout(() => {
    onTimeout()
    markReady()
  }, timeoutMs)
  void ready.then(() => clearTimeout(timer))
  return {
    socket: readySocket(base, markReady),
    ready,
    cancel: () => {
      clearTimeout(timer)
      markReady()
    }
  }
}

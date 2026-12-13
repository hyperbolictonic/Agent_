import { resolve } from 'node:path'
import type { ClientMcpTool } from '@opencode/client/mcp'
import type { ClientMcpHandle, OpenCodePort } from '../port'

/** How long a failed directory waits before it is tried again. */
const RETRY_MS = 60_000

/**
 * The map key one directory registers under, so two spellings of the same
 * folder share one socket.
 */
function directoryKey(directory: string): string {
  const full = resolve(directory)
  return process.platform === 'win32' ? full.toLowerCase() : full
}

/**
 * Exposes one named set of tools to OpenCode with a client-MCP registration per
 * session directory, created on first use so a headless app never blocks startup.
 * A directory that fails to register backs off for a minute instead of being
 * retried on every prompt.
 */
export class DirectoryBridge {
  private readonly handles = new Map<string, ClientMcpHandle>()
  private readonly pending = new Map<string, Promise<void>>()
  private readonly retryAt = new Map<string, number>()

  constructor(
    readonly name: string,
    private readonly port: OpenCodePort,
    private readonly tools: () => ClientMcpTool[],
    private readonly now: () => number = () => Date.now()
  ) {}

  /** Register this bridge's tools for one session directory; a second call is a no-op. */
  async ensure(directory: string): Promise<void> {
    const key = directoryKey(directory)
    if (this.handles.has(key)) return
    const running = this.pending.get(key)
    if (running) return running
    const retryAt = this.retryAt.get(key)
    if (retryAt !== undefined && this.now() < retryAt) return
    const task = this.register(key, directory).finally(() => this.pending.delete(key))
    this.pending.set(key, task)
    return task
  }

  /** Close every directory's registration. */
  async close(): Promise<void> {
    await Promise.allSettled([...this.pending.values()])
    const handles = [...this.handles.values()]
    this.handles.clear()
    this.retryAt.clear()
    await Promise.allSettled(handles.map((handle) => handle.close()))
  }

  private async register(key: string, directory: string): Promise<void> {
    try {
      const handle = await this.port.clientMcp(this.name, this.tools(), directory)
      this.handles.set(key, handle)
      this.retryAt.delete(key)
    } catch (error) {
      this.retryAt.set(key, this.now() + RETRY_MS)
      const message = error instanceof Error ? error.message : String(error)
      console.warn(`[${this.name}] Agent bridge unavailable for ${directory}: ${message}`)
    }
  }
}

/**
 * Wrap a port so every bridge's tools are registered for a session's directory
 * before it is created, prompted, moved or forked; a failure never blocks the
 * call, and an unknown directory is reported once per session.
 */
export function withMcpBridges(port: OpenCodePort, bridges: DirectoryBridge[]): OpenCodePort {
  const directories = new Map<string, string>()
  const warned = new Set<string>()

  /** Ask every bridge for one directory; each bridge swallows its own failure. */
  const ensureAll = async (directory: string): Promise<void> => {
    await Promise.allSettled(bridges.map((bridge) => bridge.ensure(directory)))
  }

  /** The session's directory, or null when the server cannot name one. */
  const lookup = async (id: string): Promise<string | null> => {
    try {
      return await port.sessionDirectory(id)
    } catch {
      return null
    }
  }

  /** Log a session whose directory stays unknown, once per session. */
  const miss = (id: string): void => {
    if (warned.has(id)) return
    warned.add(id)
    const names = bridges.map((bridge) => bridge.name).join(', ')
    console.warn(`[${names}] No directory for session ${id}; running without ${names} tools.`)
  }

  /** Register every bridge for a known session's directory before it is used. */
  const ensureFor = async (id: string): Promise<void> => {
    const directory = directories.get(id) ?? (await lookup(id))
    if (directory) {
      directories.set(id, directory)
      await ensureAll(directory)
    } else {
      miss(id)
    }
  }

  return {
    ...port,
    createSession: async (input) => {
      await ensureAll(input.directory)
      const session = await port.createSession(input)
      directories.set(session.id, input.directory)
      return session
    },
    prompt: async (id, text, delivery) => {
      await ensureFor(id)
      return port.prompt(id, text, delivery)
    },
    compactSession: async (id) => {
      await ensureFor(id)
      return port.compactSession(id)
    },
    waitSession: async (id) => {
      await ensureFor(id)
      return port.waitSession(id)
    },
    moveSession: async (id, directory) => {
      await port.moveSession(id, directory)
      directories.set(id, directory)
      await ensureAll(directory)
    },
    forkSession: async (id) => {
      const directory = directories.get(id) ?? (await lookup(id))
      const session = await port.forkSession(id)
      if (directory) {
        directories.set(session.id, directory)
        await ensureAll(directory)
      }
      return session
    }
  }
}

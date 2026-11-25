import type { AppEvent } from '../../shared/events'
import type { ServerStatus } from '../../shared/types'
import type { OpenCodePort } from './port'

type Listener<T> = (value: T) => void

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Own the event loop, reconnect with backoff, and broadcast status. */
export class OpenCodeSupervisor {
  private currentStatus: ServerStatus = { status: 'starting' }
  private controller: AbortController | null = null
  private stopped = true
  private attempt = 0
  private readonly eventListeners = new Set<Listener<AppEvent>>()
  private readonly statusListeners = new Set<Listener<ServerStatus>>()

  constructor(private readonly port: OpenCodePort) {}

  status(): ServerStatus {
    return this.currentStatus
  }

  onEvent(listener: Listener<AppEvent>): () => void {
    this.eventListeners.add(listener)
    return () => this.eventListeners.delete(listener)
  }

  onStatus(listener: Listener<ServerStatus>): () => void {
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  async start(): Promise<void> {
    if (!this.stopped) return
    this.stopped = false
    await this.refresh()
    void this.loop()
  }

  async stop(): Promise<void> {
    this.stopped = true
    this.controller?.abort()
    this.controller = null
    this.currentStatus = { status: 'disconnected' }
    for (const listener of this.statusListeners) listener(this.currentStatus)
  }

  private async refresh(): Promise<ServerStatus> {
    const status = await this.port.status()
    this.currentStatus = status
    for (const listener of this.statusListeners) listener(status)
    return status
  }

  private async loop(): Promise<void> {
    while (!this.stopped) {
      this.controller = new AbortController()
      try {
        const status = await this.refresh()
        if (status.status !== 'connected') {
          await delay(this.backoff())
          continue
        }
        for await (const event of this.port.events(this.controller.signal)) {
          this.attempt = 0
          for (const listener of this.eventListeners) listener(event)
        }
      } catch (error) {
        if (this.stopped) return
        for (const listener of this.eventListeners) {
          listener({ type: 'error', message: messageOf(error) })
        }
      }
      if (this.stopped) return
      await delay(this.backoff())
    }
  }

  private backoff(): number {
    const ms = Math.min(1000 * 2 ** this.attempt, 15000)
    this.attempt = Math.min(this.attempt + 1, 4)
    return ms
  }
}

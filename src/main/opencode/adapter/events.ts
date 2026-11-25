import type { AppEvent } from '../../../shared/events'
import { normalizeEvent, type RawEvent } from '../normalize'
import type { OpenCodeConnection } from './connection'

/** Turn the OpenCode SSE stream into normalized app events. */
export class OpenCodeEvents {
  constructor(private readonly connection: OpenCodeConnection) {}

  async *subscribe(signal: AbortSignal): AsyncIterable<AppEvent> {
    const client = await this.connection.connect()
    for await (const event of client.event.subscribe({ signal })) {
      const mapped = normalizeEvent(event as unknown as RawEvent)
      if (mapped) yield mapped
    }
  }
}

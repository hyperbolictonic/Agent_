import type { CreatedFork, SessionForkMode } from '../../shared/fork-types'
import type { OpenCodePort } from '../opencode/port'
import type { SessionForkStore } from './forks'

/** The port calls a briefing fork needs, so the service does not depend on the whole port. */
type ForkPort = Pick<
  OpenCodePort,
  'forkSession' | 'compactSession' | 'waitSession' | 'compactionPending' | 'compactionState'
>

/** How often the queued-compaction check runs; the service is local, so this is cheap. */
const COMPACTION_POLL_MS = 500

/**
 * How long a wait or a queued compaction may take before briefing mode gives up.
 * Expiry is a summarisation failure, which degrades to history rather than
 * blocking the IPC call forever.
 */
const COMPACTION_CAP_MS = 120_000

/** Timing knobs for the briefing wait; tests inject a clock so a cap is instant. */
interface ForkTiming {
  now?: () => number
  sleep?: (ms: number) => PollDelay
  pollMs?: number
  capMs?: number
}

/** One scheduled delay plus the handle that releases it before it fires. */
interface PollDelay {
  wait: Promise<void>
  cancel: () => void
}

/** Schedule a delay a caller can release, so a poll cannot outlive the wait. */
function pollDelay(ms: number): PollDelay {
  let handle: ReturnType<typeof setTimeout> | undefined
  const wait = new Promise<void>((resolve) => {
    handle = setTimeout(resolve, ms)
  })
  return { wait, cancel: () => clearTimeout(handle) }
}

/**
 * Copy a session and own the link from the copy back to its source. A briefing
 * fork is compacted and its summary is allowed to finish before the fork is
 * handed back; if that cannot happen the fork is still returned with its history.
 */
export class ForkService {
  private readonly now: () => number
  private readonly sleep: (ms: number) => PollDelay
  private readonly pollMs: number
  private readonly capMs: number

  constructor(
    private readonly port: ForkPort,
    private readonly forks: SessionForkStore,
    timing: ForkTiming = {}
  ) {
    this.now = timing.now ?? (() => Date.now())
    this.sleep = timing.sleep ?? pollDelay
    this.pollMs = timing.pollMs ?? COMPACTION_POLL_MS
    this.capMs = timing.capMs ?? COMPACTION_CAP_MS
  }

  /** Fork one session, optionally summarise the copy, then record where it came from. */
  async create(input: { sourceSessionID: string; mode: SessionForkMode }): Promise<CreatedFork> {
    const fork = await this.port.forkSession(input.sourceSessionID)
    const mode = input.mode === 'briefing' ? await this.briefOrHistory(fork.id) : input.mode
    await this.forks.record({
      forkID: fork.id,
      sourceID: input.sourceSessionID,
      mode,
      createdAt: this.now()
    })
    return { ...fork, mode }
  }

  /**
   * Summarise a fork, or fall back to its intact history. A fork whose summary
   * failed is still a fork; it is better to hand back history and say so than to
   * leave an unlinked orphan or claim a summary that does not exist.
   */
  private async briefOrHistory(forkID: string): Promise<SessionForkMode> {
    try {
      const admitted = await this.port.compactSession(forkID)
      await this.waitForIdle(forkID)
      await this.awaitCompaction(forkID)
      const state = await this.port.compactionState(forkID, admitted.id)
      return state === 'completed' ? 'briefing' : 'history'
    } catch {
      return 'history'
    }
  }

  /**
   * Wait for the agent loop, capped like the queue check. A service that never
   * idles is a summarisation failure, not a reason to hold the caller forever.
   * Only one poll delay is live at a time: it is released as soon as the race
   * settles, so a slow wait cannot leave a timer behind per poll.
   */
  private async waitForIdle(sessionID: string): Promise<void> {
    const deadline = this.now() + this.capMs
    const idle = this.port.waitSession(sessionID).then(() => true)
    while (true) {
      const poll = this.sleep(this.pollMs)
      const settled = await Promise.race([idle, poll.wait.then(() => false)])
      poll.cancel()
      if (settled) return
      if (this.now() >= deadline) {
        throw new Error(`the session did not become idle within ${this.capMs}ms`)
      }
    }
  }

  /**
   * Confirm the steered compaction left the queue. `waitSession` already blocks
   * until the compaction settles; this covers a service that answers the wait
   * before draining the admitted item, and the cap keeps that from hanging.
   */
  private async awaitCompaction(sessionID: string): Promise<void> {
    const deadline = this.now() + this.capMs
    while (await this.port.compactionPending(sessionID)) {
      if (this.now() >= deadline) {
        throw new Error(`the compaction was still queued after ${this.capMs}ms`)
      }
      await this.sleep(this.pollMs).wait
    }
  }
}

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CompactionState } from '../opencode/port'
import { ForkService } from './fork-service'
import { SessionForkStore } from './forks'

const NOW = 1_700_000_000_000

/** The port surface a fork service needs, with callbacks a test can drive. */
interface FakePort {
  forkSession: (sessionID: string) => Promise<{ id: string; title: string }>
  compactSession: (sessionID: string) => Promise<{ id: string }>
  waitSession: (sessionID: string) => Promise<void>
  compactionPending: (sessionID: string) => Promise<boolean>
  compactionState: (sessionID: string, messageID: string) => Promise<CompactionState>
}

interface FakeOptions {
  failFork?: boolean
  failCompact?: boolean
  failWait?: boolean
  waitHangs?: boolean
  pending?: boolean[]
  state?: CompactionState
  stateThrows?: boolean
}

/** A port that records the calls a fork makes, and can refuse, stall or degrade a step. */
function fakePort(options: FakeOptions = {}): { port: FakePort; calls: string[] } {
  const calls: string[] = []
  const pending = [...(options.pending ?? [])]
  const port: FakePort = {
    forkSession: async (sourceSessionID) => {
      calls.push(`fork:${sourceSessionID}`)
      if (options.failFork) throw new Error('fork failed')
      return { id: 'ses_fork_1', title: 'Review (fork #1)' }
    },
    compactSession: async (sessionID) => {
      calls.push(`compact:${sessionID}`)
      if (options.failCompact) throw new Error('Session is busy')
      return { id: 'msg_1' }
    },
    waitSession: async (sessionID) => {
      calls.push(`wait:${sessionID}`)
      if (options.failWait) throw new Error('Session went offline')
      if (options.waitHangs) return new Promise<void>(() => undefined)
    },
    compactionPending: async (sessionID) => {
      calls.push(`pending:${sessionID}`)
      return pending.shift() ?? false
    },
    compactionState: async (_sessionID, messageID) => {
      calls.push(`state:${messageID}`)
      if (options.stateThrows) throw new Error('message read failed')
      return options.state ?? 'completed'
    }
  }
  return { port, calls }
}

/** A delay whose timer can be released, as the service's clock seam expects. */
interface FakeDelay {
  wait: Promise<void>
  cancel: () => void
}

/** Record into the same event list as the port, so one sequence proves the order. */
function spyRecord(store: SessionForkStore, calls: string[]): void {
  const record = store.record.bind(store)
  vi.spyOn(store, 'record').mockImplementation(async (fork) => {
    calls.push(`record:${fork.forkID}`)
    await record(fork)
  })
}

/** A delay that moves the test clock and leaves nothing to release. */
function clockSleep(advance: (ms: number) => void): (ms: number) => FakeDelay {
  return (ms) => {
    advance(ms)
    return { wait: Promise.resolve(), cancel: () => undefined }
  }
}

let root: string
let forks: SessionForkStore
let service: ForkService

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'bot-factory-fork-service-'))
  forks = new SessionForkStore(join(root, 'session-forks.json'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

/** A service whose wait wins immediately; the timeout never needs to fire in these tests. */
function fastService(port: FakePort): ForkService {
  return new ForkService(port, forks, {
    now: () => NOW,
    sleep: () => ({ wait: new Promise<void>(() => undefined), cancel: () => undefined })
  })
}

describe('ForkService', () => {
  it('records a successful briefing and returns the effective mode', async () => {
    const { port, calls } = fakePort({ state: 'completed' })
    spyRecord(forks, calls)
    service = fastService(port)

    const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })

    expect(fork).toEqual({ id: 'ses_fork_1', title: 'Review (fork #1)', mode: 'briefing' })
    expect(calls).toEqual([
      'fork:ses_source_1',
      'compact:ses_fork_1',
      'wait:ses_fork_1',
      'pending:ses_fork_1',
      'state:msg_1',
      'record:ses_fork_1'
    ])
    expect(await forks.list()).toEqual([
      { forkID: 'ses_fork_1', sourceID: 'ses_source_1', mode: 'briefing', createdAt: NOW }
    ])
  })

  it.each<CompactionState>(['failed', 'unknown'])(
    'falls back to a recorded history fork when the compaction is %s',
    async (state) => {
      const { port } = fakePort({ state })
      service = fastService(port)

      const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })

      expect(fork).toEqual({ id: 'ses_fork_1', title: 'Review (fork #1)', mode: 'history' })
      expect(await forks.list()).toEqual([
        { forkID: 'ses_fork_1', sourceID: 'ses_source_1', mode: 'history', createdAt: NOW }
      ])
    }
  )

  it('falls back to history when the compaction cannot be admitted', async () => {
    const { port } = fakePort({ failCompact: true })
    service = fastService(port)

    const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })

    expect(fork.mode).toBe('history')
    expect(await forks.list()).toEqual([
      { forkID: 'ses_fork_1', sourceID: 'ses_source_1', mode: 'history', createdAt: NOW }
    ])
  })

  it('falls back to history instead of hanging when the wait exceeds the cap', async () => {
    let clock = 0
    const { port, calls } = fakePort({ waitHangs: true })
    spyRecord(forks, calls)
    service = new ForkService(port, forks, {
      now: () => clock,
      sleep: clockSleep((ms) => {
        clock += ms
      }),
      pollMs: 10,
      capMs: 25
    })

    const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })

    expect(fork.mode).toBe('history')
    expect(calls).toEqual([
      'fork:ses_source_1',
      'compact:ses_fork_1',
      'wait:ses_fork_1',
      'record:ses_fork_1'
    ])
    expect(clock).toBeGreaterThanOrEqual(25)
    expect(await forks.list()).toEqual([
      expect.objectContaining({
        forkID: 'ses_fork_1',
        sourceID: 'ses_source_1',
        mode: 'history'
      })
    ])
  })

  it('releases the poll delay when the session idles first', async () => {
    let live = 0
    let cancelled = 0
    const { port } = fakePort()
    service = new ForkService(port, forks, {
      now: () => NOW,
      sleep: () => {
        live += 1
        return {
          wait: new Promise<void>(() => undefined),
          cancel: () => {
            live -= 1
            cancelled += 1
          }
        }
      }
    })

    const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })

    expect(fork.mode).toBe('briefing')
    expect(cancelled).toBe(1)
    expect(live).toBe(0)
  })

  it('keeps at most one poll delay alive while the session never idles', async () => {
    let clock = 0
    let live = 0
    let peak = 0
    let created = 0
    const { port } = fakePort({ waitHangs: true })
    service = new ForkService(port, forks, {
      now: () => clock,
      sleep: (ms) => {
        created += 1
        live += 1
        peak = Math.max(peak, live)
        let settled = false
        const settle = (advance: boolean): void => {
          if (settled) return
          settled = true
          live -= 1
          if (advance) clock += ms
        }
        return {
          wait: Promise.resolve().then(() => settle(true)),
          cancel: () => settle(false)
        }
      },
      pollMs: 10,
      capMs: 35
    })

    const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })

    expect(fork.mode).toBe('history')
    expect(clock).toBeGreaterThanOrEqual(35)
    expect(created).toBe(4)
    expect(peak).toBe(1)
    expect(live).toBe(0)
  })

  it('falls back to history when a queued compaction never clears', async () => {
    let clock = 0
    const { port } = fakePort({ pending: Array.from({ length: 10 }, () => true) })
    service = new ForkService(port, forks, {
      now: () => clock,
      sleep: clockSleep((ms) => {
        clock += ms
      }),
      pollMs: 10,
      capMs: 25
    })

    const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })

    expect(fork.mode).toBe('history')
    expect(clock).toBeGreaterThanOrEqual(25)
    expect(await forks.list()).toEqual([
      expect.objectContaining({
        forkID: 'ses_fork_1',
        sourceID: 'ses_source_1',
        mode: 'history'
      })
    ])
  })

  it('still throws and records nothing when the fork itself fails', async () => {
    const { port, calls } = fakePort({ failFork: true })
    spyRecord(forks, calls)
    service = fastService(port)

    await expect(
      service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })
    ).rejects.toThrow('fork failed')
    expect(calls).toEqual(['fork:ses_source_1'])
    expect(await forks.list()).toEqual([])
  })

  it('propagates a store failure after a good fork', async () => {
    const { port } = fakePort({ state: 'completed' })
    vi.spyOn(forks, 'record').mockRejectedValue(new Error('disk full'))
    service = fastService(port)

    await expect(
      service.create({ sourceSessionID: 'ses_source_1', mode: 'briefing' })
    ).rejects.toThrow('disk full')
  })

  it('does not touch compaction in history mode and returns history', async () => {
    const { port, calls } = fakePort()
    spyRecord(forks, calls)
    service = fastService(port)

    const fork = await service.create({ sourceSessionID: 'ses_source_1', mode: 'history' })

    expect(fork).toEqual({ id: 'ses_fork_1', title: 'Review (fork #1)', mode: 'history' })
    expect(calls).toEqual(['fork:ses_source_1', 'record:ses_fork_1'])
    expect(await forks.list()).toEqual([
      { forkID: 'ses_fork_1', sourceID: 'ses_source_1', mode: 'history', createdAt: NOW }
    ])
  })
})

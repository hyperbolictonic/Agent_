import { describe, expect, it, vi } from 'vitest'
import { RunWatcher } from './watcher'

describe('run watcher', () => {
  it('resolves a waiter when the run finishes', async () => {
    const watcher = new RunWatcher()
    const result = watcher.wait('session-1', 10_000)
    watcher.observe({ type: 'run.status', sessionID: 'session-1', status: 'succeeded' })
    await expect(result).resolves.toBe('succeeded')
  })

  it('remembers a completion that arrives before the wait starts', async () => {
    const watcher = new RunWatcher()
    watcher.observe({ type: 'run.status', sessionID: 'session-1', status: 'failed' })
    await expect(watcher.wait('session-1', 10_000)).resolves.toBe('failed')
  })

  it('resolves every waiter on one session', async () => {
    const watcher = new RunWatcher()
    const first = watcher.wait('session-1', 10_000)
    const second = watcher.wait('session-1', 10_000)
    watcher.observe({ type: 'run.status', sessionID: 'session-1', status: 'succeeded' })
    await expect(Promise.all([first, second])).resolves.toEqual(['succeeded', 'succeeded'])
  })

  it('ignores a stale completion once a new run begins', async () => {
    vi.useFakeTimers()
    try {
      const watcher = new RunWatcher()
      watcher.observe({ type: 'run.status', sessionID: 'session-1', status: 'succeeded' })
      watcher.begin('session-1')
      const result = watcher.wait('session-1', 1_000)
      await vi.advanceTimersByTimeAsync(1_000)
      await expect(result).resolves.toBe('timeout')
    } finally {
      vi.useRealTimers()
    }
  })
})

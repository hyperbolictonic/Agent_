import { describe, expect, it } from 'vitest'
import { serialise } from './send-queue'

/** A promise resolved by hand, to control when a queued task finishes. */
function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => {}
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('serialise', () => {
  it('runs tasks for one key in the order they were queued', async () => {
    const queues = new Map<string, Promise<unknown>>()
    const order: string[] = []
    const first = deferred()

    const a = serialise(queues, 'session', async () => {
      order.push('a:start')
      await first.promise
      order.push('a:end')
    })
    const b = serialise(queues, 'session', async () => {
      order.push('b:start')
    })

    await Promise.resolve()
    expect(order).toEqual(['a:start'])

    first.resolve()
    await Promise.all([a, b])
    expect(order).toEqual(['a:start', 'a:end', 'b:start'])
  })

  it('does not let another key wait', async () => {
    const queues = new Map<string, Promise<unknown>>()
    const held = deferred()
    const order: string[] = []

    const slow = serialise(queues, 'one', async () => {
      await held.promise
      order.push('one')
    })
    await serialise(queues, 'two', async () => {
      order.push('two')
    })

    expect(order).toEqual(['two'])
    held.resolve()
    await slow
    expect(order).toEqual(['two', 'one'])
  })

  it('runs the next task after a failure and keeps the error with its caller', async () => {
    const queues = new Map<string, Promise<unknown>>()
    const order: string[] = []

    const failed = serialise(queues, 'session', async () => {
      order.push('boom')
      throw new Error('send failed')
    })
    const after = serialise(queues, 'session', async () => {
      order.push('after')
    })

    await expect(failed).rejects.toThrow('send failed')
    await after
    expect(order).toEqual(['boom', 'after'])
  })

  it('forgets a key once its queue is empty', async () => {
    const queues = new Map<string, Promise<unknown>>()

    await serialise(queues, 'session', async () => {})
    expect(queues.size).toBe(0)
  })

  it('keeps the tail when another task is queued before the first settles', async () => {
    const queues = new Map<string, Promise<unknown>>()
    const held = deferred()
    const order: string[] = []

    const first = serialise(queues, 'session', async () => {
      order.push('a')
      await held.promise
    })
    const second = serialise(queues, 'session', async () => {
      order.push('b')
    })
    const third = serialise(queues, 'session', async () => {
      order.push('c')
    })

    await Promise.resolve()
    expect(order).toEqual(['a'])

    held.resolve()
    await Promise.all([first, second, third])
    expect(order).toEqual(['a', 'b', 'c'])
    expect(queues.size).toBe(0)
  })

  it('forgets a key even when the tail rejected', async () => {
    const queues = new Map<string, Promise<unknown>>()

    await expect(
      serialise(queues, 'session', async () => {
        throw new Error('boom')
      })
    ).rejects.toThrow('boom')

    expect(queues.size).toBe(0)
  })
})

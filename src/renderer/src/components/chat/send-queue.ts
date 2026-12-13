/**
 * Run work for one key at a time, in order.
 *
 * A specialist turn is a sequence - switch the agent, send, restore the lead -
 * and two submissions that overlap can restore the lead while the other send is
 * still starting, so the wrong agent answers. Chaining per session keeps each
 * sequence whole; a failed task does not block the one behind it.
 *
 * @param queues - the pending tail per key, held by the caller
 * @param key - what must not interleave, a session id here
 * @param work - the sequence to run once the previous one settles
 */
export function serialise<T>(
  queues: Map<string, Promise<unknown>>,
  key: string,
  work: () => Promise<T>
): Promise<T> {
  const previous = queues.get(key) ?? Promise.resolve()
  const next = previous.then(work, work)
  queues.set(key, next)
  return next.finally(() => {
    if (queues.get(key) === next) queues.delete(key)
  })
}

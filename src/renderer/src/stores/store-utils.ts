/** Turn an unknown thrown value into a display string. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Generate a server-valid message id, shared by the prompt and its optimistic row. */
export function messageID(): string {
  return `msg_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

/** Combine changed fields with the new error line. */
function updateOf<S>(fields: Partial<S>, error: string | null): Partial<S> {
  return { ...fields, error }
}

/**
 * Run one store mutation and fold its result into state.
 * A failure records `error` and hands the caller undefined.
 */
export async function settle<T, S extends { error: string | null }>(
  set: (update: (state: S) => Partial<S>) => void,
  request: () => Promise<T>,
  apply?: (value: T, state: S) => Partial<S>
): Promise<T | undefined> {
  try {
    const value = await request()
    set((state) => updateOf(apply ? apply(value, state) : {}, null))
    return value
  } catch (error) {
    set(() => updateOf({}, messageOf(error)))
    return undefined
  }
}

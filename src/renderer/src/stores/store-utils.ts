/** Turn an unknown thrown value into a display string. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Generate a temporary id for an optimistic local row. */
export function localID(): string {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

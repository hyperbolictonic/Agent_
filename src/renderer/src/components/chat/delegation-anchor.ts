import type { ChatTurn } from '../../../../shared/types'

/** Characters that continue an id, so the prefix of a longer id never matches. */
const ID_CHAR = /[\w-]/

/** Where `id` appears in `text` as a whole id, or -1 when only a longer id holds it. */
function wholeIDIndex(text: string, id: string): number {
  let from = 0
  for (;;) {
    const at = text.indexOf(id, from)
    if (at < 0) return -1
    const before = at > 0 ? text[at - 1] : ''
    const after = text[at + id.length] ?? ''
    if (!ID_CHAR.test(before) && !ID_CHAR.test(after)) return at
    from = at + 1
  }
}

/**
 * When to use: find the turn that spawned a child thread, to scroll a returning
 * parent conversation back to the moment the thread was delegated.
 *
 * The spawn leaves one `subagent` tool part whose output names the child's full
 * session id. A title or input that merely mentions the id is not a match, and a
 * longer id that contains it as a prefix is not a match either.
 *
 * @param turns - the parent session's transcript, in order
 * @param childID - the child's full session id
 * @returns the first spawning turn's id, or null when the transcript has none
 */
export function findDelegationTurn(turns: ChatTurn[], childID: string): string | null {
  if (!childID) return null
  for (const turn of turns) {
    for (const part of turn.parts) {
      if (part.type !== 'tool' || part.name !== 'subagent') continue
      if (typeof part.output !== 'string') continue
      if (wholeIDIndex(part.output, childID) >= 0) return turn.id
    }
  }
  return null
}

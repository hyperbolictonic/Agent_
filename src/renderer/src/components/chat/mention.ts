import type { ChatParticipant } from '../../../../shared/chat-types'

/** The `@query` the caret sits in, if any. */
export interface MentionToken {
  /** Index of the `@`. */
  start: number
  /** Index just past the token, so a pick replaces the whole word. */
  end: number
  /** What follows the `@`, without it. */
  query: string
}

const QUERY = /^[A-Za-z0-9-]*$/

/**
 * Find the mention token around the caret.
 *
 * The `@` has to open the word, so `name@example` never starts a menu. The
 * token ends at the next whitespace, which lets a pick replace a half-typed
 * handle even when the caret is in the middle of it.
 */
export function mentionToken(text: string, caret: number): MentionToken | null {
  if (caret < 0 || caret > text.length) return null
  const before = text.slice(0, caret)
  const start = before.search(/\S*$/)
  if (start < 0 || text[start] !== '@') return null
  const query = text.slice(start + 1, caret)
  if (!QUERY.test(query)) return null
  const rest = text.slice(caret).search(/\s/)
  return { start, end: rest < 0 ? text.length : caret + rest, query }
}

/** Replace the token with `@handle`, keeping a single trailing space. */
export function applyMention(
  text: string,
  token: MentionToken,
  handle: string
): { text: string; caret: number } {
  const rest = text[token.end] === ' ' ? text.slice(token.end + 1) : text.slice(token.end)
  const insert = `@${handle} `
  return {
    text: text.slice(0, token.start) + insert + rest,
    caret: token.start + insert.length
  }
}

/** Participants whose handle or name matches, handle prefixes first. */
export function matchMentions(
  participants: ChatParticipant[],
  query: string,
  limit = 6
): ChatParticipant[] {
  const needle = query.toLowerCase()
  const prefix = participants.filter((item) => item.handle.startsWith(needle))
  const named = participants.filter(
    (item) => !prefix.includes(item) && item.name.toLowerCase().includes(needle)
  )
  return [...prefix, ...named].slice(0, limit)
}

import type { ChatParticipant } from '../../../../shared/chat-types'
import type { SessionCandidate } from './session-candidates'

/** The `@query`, `#query` or `/query` the caret sits in, if any. */
export interface InlineToken {
  /** The sigil that opened the token. */
  sigil: '@' | '#' | '/'
  /** Index of the sigil. */
  start: number
  /** Index just past the token, so a pick replaces the whole word. */
  end: number
  /** What follows the sigil, without it. */
  query: string
}

/** The `@query` token, kept for callers that only complete agents. */
export interface MentionToken extends InlineToken {
  sigil: '@'
}

const QUERY = /^[A-Za-z0-9_-]*$/

/**
 * Find the inline token around the caret for one of `sigils`.
 *
 * The sigil has to open the word, so `name@example` never starts a menu. The
 * token ends at the next whitespace, which lets a pick replace a half-typed
 * handle even when the caret is in the middle of it.
 */
export function inlineToken(
  text: string,
  caret: number,
  sigils: readonly InlineToken['sigil'][] = ['@', '#', '/']
): InlineToken | null {
  if (caret < 0 || caret > text.length) return null
  const before = text.slice(0, caret)
  const start = before.search(/\S*$/)
  if (start < 0) return null
  const sigil = text[start]
  if (sigil !== '@' && sigil !== '#' && sigil !== '/') return null
  if (!sigils.includes(sigil)) return null
  const query = text.slice(start + 1, caret)
  if (!QUERY.test(query)) return null
  const rest = text.slice(caret).search(/\s/)
  return { sigil, start, end: rest < 0 ? text.length : caret + rest, query }
}

/** The `@` token around the caret. */
export function mentionToken(text: string, caret: number): MentionToken | null {
  return inlineToken(text, caret, ['@']) as MentionToken | null
}

/** Replace a token with `@handle` or `#handle`, keeping a single trailing space. */
export function applyToken(
  text: string,
  token: InlineToken,
  handle: string
): { text: string; caret: number } {
  const rest = text[token.end] === ' ' ? text.slice(token.end + 1) : text.slice(token.end)
  const insert = `${token.sigil}${handle} `
  return {
    text: text.slice(0, token.start) + insert + rest,
    caret: token.start + insert.length
  }
}

/** Replace an `@` token, kept for callers that only complete agents. */
export function applyMention(
  text: string,
  token: InlineToken,
  handle: string
): { text: string; caret: number } {
  return applyToken(text, token, handle)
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

/**
 * Sessions whose handle or title matches. An empty query lists every session,
 * so `#` opens the list immediately; a `#` that filters to nothing closes it
 * and the text stays literal.
 */
export function matchSessions(
  candidates: SessionCandidate[],
  query: string,
  limit = 6
): SessionCandidate[] {
  const needle = query.toLowerCase()
  const handle = needle ? candidates.filter((item) => item.handle.startsWith(needle)) : candidates
  const title = candidates.filter(
    (item) => !handle.includes(item) && item.title.toLowerCase().includes(needle)
  )
  return [...handle, ...title].slice(0, limit)
}

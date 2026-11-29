import { describe, expect, it } from 'vitest'
import type { ChatParticipant } from '../../../../shared/chat-types'
import { applyMention, matchMentions, mentionToken } from './mention'

const ADA: ChatParticipant = {
  kind: 'agent',
  id: 'bot-1',
  name: 'Ada Lovelace',
  handle: 'ada-lovelace',
  description: ''
}

const PLAN: ChatParticipant = {
  kind: 'opencode',
  id: 'plan',
  name: 'Plan',
  handle: 'plan',
  description: ''
}

describe('mention completion', () => {
  it('finds a token only when @ opens the word', () => {
    expect(mentionToken('hello @as', 9)).toEqual({ start: 6, end: 9, query: 'as' })
    expect(mentionToken('hello @', 7)).toEqual({ start: 6, end: 7, query: '' })
    expect(mentionToken('@ada', 4)).toEqual({ start: 0, end: 4, query: 'ada' })
    expect(mentionToken('mail me@example', 15)).toBeNull()
    expect(mentionToken('hello @ada,', 11)).toBeNull()
    expect(mentionToken('hello @ada', 0)).toBeNull()
  })

  it('ends the token at the next whitespace so a pick replaces the whole word', () => {
    expect(mentionToken('hi @ada there', 6)).toEqual({ start: 3, end: 7, query: 'ad' })
  })

  it('replaces the token and leaves one trailing space', () => {
    const token = { start: 3, end: 6, query: 'ad' }
    expect(applyMention('hi @ad there', token, 'ada')).toEqual({
      text: 'hi @ada there',
      caret: 8
    })
    expect(applyMention('hi @ad', token, 'ada')).toEqual({ text: 'hi @ada ', caret: 8 })
  })

  it('matches handles first, then names, case-insensitively', () => {
    const all = [ADA, PLAN]
    expect(matchMentions(all, 'ada').map((item) => item.handle)).toEqual(['ada-lovelace'])
    expect(matchMentions(all, 'love').map((item) => item.handle)).toEqual(['ada-lovelace'])
    expect(matchMentions(all, '').map((item) => item.handle)).toEqual(['ada-lovelace', 'plan'])
  })
})

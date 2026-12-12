import { useState, type KeyboardEvent } from 'react'
import type { ChatParticipant } from '../../../../shared/chat-types'
import { matchCommands, SLASH_COMMANDS, type SlashCommand } from './commands'
import { applyToken, inlineToken, matchMentions, matchSessions, type InlineToken } from './mention'
import type { SessionCandidate } from './session-candidates'

/** One row in the composer's completion list. */
export type Completion =
  | { kind: 'agent'; participant: ChatParticipant }
  | { kind: 'session'; session: SessionCandidate }
  | { kind: 'command'; command: SlashCommand }

/** Where the composer's text comes from and where each change goes. */
export interface MentionsOptions {
  /** Text to restore when the composer mounts. The caret starts after it. */
  initial?: string
  /** Called with the new text on every edit, including reset. */
  onChange?: (text: string) => void
}

/** Text, caret, and the completion list the composer shows above it. */
export interface Mentions {
  text: string
  caret: number
  items: Completion[]
  open: boolean
  active: number
  change: (value: string, caret: number) => void
  select: (caret: number) => void
  pick: (item: Completion) => void
  keyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => boolean
  dismiss: () => void
  reset: () => void
}

function completionsFor(
  token: InlineToken | null,
  participants: ChatParticipant[],
  sessions: SessionCandidate[],
  commands: SlashCommand[]
): Completion[] {
  if (!token) return []
  if (token.sigil === '@') {
    return matchMentions(participants, token.query).map((participant) => ({
      kind: 'agent' as const,
      participant
    }))
  }
  if (token.sigil === '/') {
    return matchCommands(token.query, commands).map((command) => ({
      kind: 'command' as const,
      command
    }))
  }
  return matchSessions(sessions, token.query).map((session) => ({
    kind: 'session' as const,
    session
  }))
}

/** Track the composer text and complete `@handle`, `#session` and `/command`. */
export function useMentions(
  participants: ChatParticipant[],
  sessions: SessionCandidate[] = [],
  commands: SlashCommand[] = SLASH_COMMANDS,
  options: MentionsOptions = {}
): Mentions {
  const [text, setText] = useState(options.initial ?? '')
  const [caret, setCaret] = useState(options.initial?.length ?? 0)
  const [active, setActive] = useState(0)
  const [dismissed, setDismissed] = useState<string | null>(null)

  const token = inlineToken(text, caret)
  const key = token ? `${token.sigil}${token.start}:${token.query}` : ''
  const items = completionsFor(token, participants, sessions, commands)
  const open = Boolean(token) && items.length > 0 && dismissed !== key

  const change = (value: string, next: number): void => {
    setText(value)
    setCaret(next)
    setActive(0)
    setDismissed(null)
    options.onChange?.(value)
  }

  const select = (next: number): void => setCaret(next)

  const pick = (item: Completion): void => {
    if (!token) return
    const handle =
      item.kind === 'agent'
        ? item.participant.handle
        : item.kind === 'session'
          ? item.session.handle
          : item.command.name
    const result = applyToken(text, token, handle)
    const next = inlineToken(result.text, result.caret)
    setText(result.text)
    setCaret(result.caret)
    setActive(0)
    // Keep the list closed for the token just inserted, even if the caret
    // repaints a character earlier and lands back inside it.
    setDismissed(next ? `${next.sigil}${next.start}:${next.query}` : null)
    options.onChange?.(result.text)
  }

  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!open) return false
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((current) => (current + 1) % items.length)
      return true
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((current) => (current - 1 + items.length) % items.length)
      return true
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      pick(items[active] ?? items[0])
      return true
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setDismissed(key)
      return true
    }
    return false
  }

  const dismiss = (): void => {
    if (token) setDismissed(key)
  }

  const reset = (): void => {
    setText('')
    setCaret(0)
    setActive(0)
    setDismissed(null)
    options.onChange?.('')
  }

  return { text, caret, items, open, active, change, select, pick, keyDown, dismiss, reset }
}

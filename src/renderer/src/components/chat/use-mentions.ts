import { useState, type KeyboardEvent } from 'react'
import type { ChatParticipant } from '../../../../shared/chat-types'
import { applyMention, matchMentions, mentionToken } from './mention'

/** Text, caret, and the mention list the composer shows above it. */
export interface Mentions {
  text: string
  caret: number
  items: ChatParticipant[]
  open: boolean
  active: number
  change: (value: string, caret: number) => void
  select: (caret: number) => void
  pick: (participant: ChatParticipant) => void
  keyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => boolean
  dismiss: () => void
  reset: () => void
}

/** Track the composer text and complete `@handle` mentions in it. */
export function useMentions(participants: ChatParticipant[]): Mentions {
  const [text, setText] = useState('')
  const [caret, setCaret] = useState(0)
  const [active, setActive] = useState(0)
  const [dismissed, setDismissed] = useState<string | null>(null)

  const token = mentionToken(text, caret)
  const key = token ? `${token.start}:${token.query}` : ''
  const items = token ? matchMentions(participants, token.query) : []
  const open = Boolean(token) && items.length > 0 && dismissed !== key

  const change = (value: string, next: number): void => {
    setText(value)
    setCaret(next)
    setActive(0)
    setDismissed(null)
  }

  const select = (next: number): void => setCaret(next)

  const pick = (participant: ChatParticipant): void => {
    if (!token) return
    const result = applyMention(text, token, participant.handle)
    const next = mentionToken(result.text, result.caret)
    setText(result.text)
    setCaret(result.caret)
    setActive(0)
    // Keep the list closed for the mention just inserted, even if the caret
    // repaints a character earlier and lands back inside it.
    setDismissed(next ? `${next.start}:${next.query}` : null)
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
  }

  return { text, caret, items, open, active, change, select, pick, keyDown, dismiss, reset }
}

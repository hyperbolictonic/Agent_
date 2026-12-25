/** A loose hast node; only the fields the reply text helpers read. */
interface NodeLike {
  type?: string
  value?: string
  tagName?: string
  children?: unknown[]
}

/** The plain words a markdown node renders, with formatting dropped. */
export function markdownText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const current = node as NodeLike
  if (current.type === 'text' && typeof current.value === 'string') return current.value
  if (current.tagName === 'br') return '\n'
  if (!Array.isArray(current.children)) return ''
  return current.children.map(markdownText).join('')
}

/**
 * Whether a paragraph is a short standalone section label such as
 * "What landed:" — models write these without markdown heading syntax.
 */
export function isLabelText(text: string): boolean {
  const value = text.trim()
  return value.length >= 2 && value.length <= 80 && value.endsWith(':') && !/[.!?\n]/.test(value)
}

/** Whether a paragraph ends on a question, so the reply is asking the reader. */
export function isQuestionText(text: string): boolean {
  const value = text.trim()
  return value.length > 1 && value.endsWith('?')
}

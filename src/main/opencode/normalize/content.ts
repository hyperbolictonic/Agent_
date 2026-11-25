import type { RawToolState } from './types'

/** Flatten OpenCode tool content into displayable text. */
export function textFromContent(content: RawToolState['content']): string | undefined {
  if (!content) return undefined
  const text = content
    .filter((item) => item.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text)
    .join('\n')
    .trim()
  return text || undefined
}

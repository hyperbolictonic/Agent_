/** One piece of a reply: prose for the markdown renderer, or an image. */
export type MarkdownSegment =
  | { kind: 'text'; text: string }
  | { kind: 'image'; src: string; alt: string }

/** `![alt](src)` with an optional title; `<src>` allows spaces. */
const IMAGE = /!\[([^\]]*)\]\(\s*(?:<([^>\n]+)>|([^)\s]+))\s*(?:"[^"]*")?\s*\)/g

/** A closed fenced code block, which must not have its images rendered. */
const FENCE = /(^|\n)(```|~~~)[\s\S]*?\2[^\n]*(?:\n|$)/g

/**
 * When to use: split a reply so its images bypass the markdown renderer.
 *
 * Streamdown hardens markdown with `rehype-harden`, which replaces an image it
 * does not recognise with the text "Image blocked" before any component can see
 * it, and exposes no way to allow a workspace scheme. Lifting images out of the
 * text keeps that hardening for links while letting a reply's own image be
 * resolved against the workspace and drawn properly. A closed code fence stays
 * one opaque text segment, so an example that mentions an image stays code.
 */
export function splitMarkdownImages(text: string): MarkdownSegment[] {
  const segments: MarkdownSegment[] = []

  const scan = (chunk: string): void => {
    let last = 0
    for (const match of chunk.matchAll(IMAGE)) {
      const index = match.index ?? 0
      if (index > last) segments.push({ kind: 'text', text: chunk.slice(last, index) })
      const src = (match[2] ?? match[3] ?? '').trim()
      if (src) segments.push({ kind: 'image', src, alt: match[1] ?? '' })
      else segments.push({ kind: 'text', text: match[0] })
      last = index + match[0].length
    }
    if (last < chunk.length) segments.push({ kind: 'text', text: chunk.slice(last) })
  }

  let cursor = 0
  for (const fence of text.matchAll(FENCE)) {
    const start = (fence.index ?? 0) + (fence[1]?.length ?? 0)
    scan(text.slice(cursor, start))
    const end = (fence.index ?? 0) + fence[0].length
    segments.push({ kind: 'text', text: text.slice(start, end) })
    cursor = end
  }
  scan(text.slice(cursor))

  return segments.length > 0 ? segments : [{ kind: 'text', text }]
}

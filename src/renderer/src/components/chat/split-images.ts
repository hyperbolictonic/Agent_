/** One piece of a reply: prose for the markdown renderer, or an image. */
export type MarkdownSegment =
  { kind: 'text'; text: string } | { kind: 'image'; src: string; alt: string }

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

/** One image a gallery block shows. */
export interface MarkdownImageRef {
  src: string
  alt: string
}

/** What a reply renders as: prose for the markdown renderer, or one gallery. */
export type MarkdownBlock =
  { kind: 'text'; text: string } | { kind: 'gallery'; images: MarkdownImageRef[] }

/**
 * When to use: turn a reply's segments into what it renders, so several examples
 * a reply shows one per line become one gallery the lightbox can step through.
 *
 * An image starts a run and a following image joins it while only whitespace
 * separates them. Whitespace inside the run is layout, so it is dropped;
 * whitespace at either edge is kept, so the prose around the gallery keeps its
 * spacing. Text with any content ends the run. A run of one is still a gallery,
 * which the gallery already draws at a single image's own size.
 */
export function groupMarkdownImages(segments: MarkdownSegment[]): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = []
  let run: MarkdownImageRef[] = []
  let gap = ''

  // Close the run: the gallery first, then the whitespace that followed it.
  const endRun = (): void => {
    if (run.length === 0) return
    blocks.push({ kind: 'gallery', images: run })
    run = []
    if (gap) blocks.push({ kind: 'text', text: gap })
    gap = ''
  }

  for (const segment of segments) {
    if (segment.kind === 'image') {
      // Joining a run: the whitespace between the two images is not content.
      if (run.length > 0) gap = ''
      run.push({ src: segment.src, alt: segment.alt })
      continue
    }
    if (run.length === 0) {
      blocks.push({ kind: 'text', text: segment.text })
      continue
    }
    if (segment.text.trim() === '') {
      gap += segment.text
      continue
    }
    endRun()
    blocks.push({ kind: 'text', text: segment.text })
  }
  endRun()

  return blocks
}

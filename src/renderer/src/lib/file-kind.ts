/** The kind of preview a path asks for, chosen from its extension. */
export type FileKind = 'image' | 'video' | 'audio' | 'table' | 'markdown' | 'pdf' | 'code'

const IMAGE = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'ico', 'svg'])
const VIDEO = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv'])
const AUDIO = new Set(['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus'])
const TABLE = new Set(['csv', 'tsv'])
const MARKDOWN = new Set(['md', 'mdx'])
const PDF = new Set(['pdf'])

/** The extension a path ends with, lowercased, without the dot. */
export function extensionOf(path: string): string {
  const dot = nameOf(path).lastIndexOf('.')
  return dot <= 0
    ? ''
    : nameOf(path)
        .slice(dot + 1)
        .toLowerCase()
}

/** The file's own name, without its directory. */
export function nameOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/** Which wrapper should show this file. */
export function fileKind(path: string): FileKind {
  const extension = extensionOf(path)
  if (IMAGE.has(extension)) return 'image'
  if (VIDEO.has(extension)) return 'video'
  if (AUDIO.has(extension)) return 'audio'
  if (TABLE.has(extension)) return 'table'
  if (MARKDOWN.has(extension)) return 'markdown'
  if (PDF.has(extension)) return 'pdf'
  return 'code'
}

/** True for kinds the browser renders from a URL instead of decoded text. */
export function isMediaKind(kind: FileKind): boolean {
  return kind === 'image' || kind === 'video' || kind === 'audio'
}

/** The delimiter a table file uses. */
export function tableDelimiter(path: string): string {
  return extensionOf(path) === 'tsv' ? '\t' : ','
}

import { isAbsolute, relative, resolve, sep } from 'node:path'
import type { ToolPart } from '../../../shared/types'

/** One image a tool returned, as the transcript carries it. */
type ToolImage = NonNullable<ToolPart['images']>[number]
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

/** A path the workspace protocol can serve: relative, and not climbing out. */
function workspacePath(root: string, uri: string): string | null {
  // An absolute path is a workspace path only when it sits under the root.
  if (isAbsolute(uri)) {
    const path = relative(root, uri)
    // `..cache` is a real directory; only a parent step escapes.
    if (!path || path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path)) return null
    return path.split(sep).join('/')
  }
  // A scheme of its own is not a workspace path; a remote image URL would
  // otherwise become a bogus agent-file URL and quietly 404. Windows drive
  // letters are absolute and have already been handled above.
  if (/^[a-z][a-z0-9+.-]*:/i.test(uri)) return null
  return uri
}

/**
 * The images a tool returned. OpenCode reports tool output as text parts and
 * file parts; an image result is a file part with an image mime. A `data:` URI
 * is already displayable, an absolute path is made relative to the session's
 * workspace so the renderer can fetch it over `agent-file://`, and anything
 * outside that workspace is dropped rather than served.
 *
 * @param content - the tool's output parts
 * @param root - the session's workspace, when known
 */
export function imagesFromContent(
  content: RawToolState['content'],
  root?: string | null
): ToolImage[] | undefined {
  if (!content) return undefined
  const images: ToolImage[] = []
  for (const item of content) {
    if (item.type !== 'file' || typeof item.uri !== 'string') continue
    if (!item.mime?.startsWith('image/')) continue
    const src = item.uri.startsWith('data:') ? item.uri : root ? workspacePath(root, item.uri) : null
    if (!src) continue
    // The absolute path is what a person copies; an inline image has none.
    const path = src.startsWith('data:') ? undefined : resolve(root ?? '', src)
    images.push({
      src,
      ...(item.name ? { name: item.name } : {}),
      ...(path ? { path } : {})
    })
  }
  return images.length > 0 ? images : undefined
}
